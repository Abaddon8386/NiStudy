// Kaiwa theo kịch bản: data/vi/kaiwa/<level>/<NN>-<slug>.json, kiểm định dạng, dựng dòng kaiwa_scripts.
// Đặc tả: speaking-spec mục 1 và 2. Tái dùng hàm ruby/kanji/NFC của reading.mjs.
import { nfcDeep } from './grammar.mjs';
import { checkRuby, loadReadingFiles } from './reading.mjs';

const LEVELS = ['N5', 'N4'];
const STATUS = ['nhap', 'duyet'];
const KEYS = ['id', 'level', 'order', 'title', 'title_ja', 'title_ruby', 'scene_vi', 'role_vi', 'speakers', 'turns', 'trang_thai', 'nguoi_bien_soan'];
const HAN = /[\p{Script=Han}々]/u;
const str = (v) => typeof v === 'string' && v.trim() !== '';

/** Đọc `<dir>/<level>/*.json` (cùng định dạng thư mục với bài đọc/nghe). */
export const loadKaiwaFiles = loadReadingFiles;

function checkSpeakers(e, p) {
  if (!Array.isArray(p.speakers) || p.speakers.length !== 2) {
    e.push('speakers phải có đúng 2 người (p và u)');
    return;
  }
  const ids = p.speakers.map((s) => s?.id);
  if (!(ids.includes('p') && ids.includes('u'))) e.push('speakers phải gồm id "p" (người kia) và "u" (người học)');
  p.speakers.forEach((s, i) => {
    const w = `speakers[${i}]`;
    if (!s || typeof s !== 'object') {
      e.push(`${w} không phải đối tượng`);
      return;
    }
    if (!str(s.name)) e.push(`${w}.name rỗng`);
    else if (HAN.test(s.name)) e.push(`${w}.name không được chứa kanji (viết kana/katakana)`);
    else if (s.id === 'u' && s.name !== 'あなた') e.push(`${w}.name của người học phải là "あなた"`);
    if (!str(s.name_vi)) e.push(`${w}.name_vi rỗng`);
  });
}

function checkTurns(e, p, level, kanjiLevels) {
  if (!Array.isArray(p.turns) || p.turns.length < 6 || p.turns.length > 16) {
    e.push(`turns phải có 6–16 lượt (có ${Array.isArray(p.turns) ? p.turns.length : 'không phải mảng'})`);
    return;
  }
  let nu = 0;
  p.turns.forEach((t, i) => {
    const w = `turns[${i}]`;
    if (!t || typeof t !== 'object') {
      e.push(`${w} không phải đối tượng`);
      return;
    }
    if (t.speaker !== 'p' && t.speaker !== 'u') {
      e.push(`${w}.speaker "${t.speaker}" phải là p hoặc u`);
      return;
    }
    if (t.speaker === 'u' && p.turns[i - 1]?.speaker === 'u') e.push(`${w}: hai lượt u liền nhau`);
    if (t.speaker === 'p') {
      checkRuby(e, w, t.ja, t.ruby, level, kanjiLevels);
      if (!str(t.vi)) e.push(`${w}.vi rỗng`);
      if ('options' in t) e.push(`${w}: lượt p không có options`);
      return;
    }
    nu++;
    if (!Array.isArray(t.options) || t.options.length !== 3) {
      e.push(`${w}.options phải có đúng 3 phương án`);
      return;
    }
    let right = 0;
    t.options.forEach((o, j) => {
      const ow = `${w}.options[${j}]`;
      if (!o || typeof o !== 'object') {
        e.push(`${ow} không phải đối tượng`);
        return;
      }
      checkRuby(e, ow, o.ja, o.ruby, level, kanjiLevels);
      if (!str(o.vi)) e.push(`${ow}.vi rỗng`);
      if (!str(o.feedback_vi)) e.push(`${ow}.feedback_vi rỗng`);
      if (typeof o.correct !== 'boolean') e.push(`${ow}.correct phải là true/false`);
      else if (o.correct) right++;
    });
    if (right !== 1) e.push(`${w}: phải có đúng 1 phương án correct (có ${right})`);
    if (new Set(t.options.map((o) => o?.ja)).size !== 3) e.push(`${w}: 3 phương án ja phải khác nhau`);
  });
  if (nu < 3 || nu > 6) e.push(`số lượt u ${nu} ngoài khoảng 3–6`);
}

/** Lỗi của một kịch bản (mảng chuỗi, rỗng nếu hợp lệ). `file` dạng "n5/01-slug.json". */
export function validateKaiwaScript(p, dirLevel, file, kanjiLevels) {
  const e = [];
  if (!p || typeof p !== 'object' || Array.isArray(p)) return ['không phải đối tượng JSON'];
  for (const k of KEYS) if (!(k in p)) e.push(`thiếu khóa "${k}"`);
  if (e.length) return e;

  if (!LEVELS.includes(p.level)) e.push('level phải là N5 hoặc N4');
  else if (dirLevel && dirLevel !== p.level) e.push(`level ${p.level} không khớp thư mục ${dirLevel}`);
  const level = LEVELS.includes(p.level) ? p.level : 'N4';
  const lv = String(p.level).toLowerCase();

  if (!(Number.isInteger(p.order) && p.order >= 1)) e.push('order phải là số nguyên >= 1');
  if (file) {
    const fm = /(?:^|\/)(\d+)-([^/]+)\.json$/.exec(file);
    if (!fm) e.push('tên file phải dạng <NN>-<slug>.json');
    else {
      if (Number.isInteger(p.order) && Number(fm[1]) !== p.order) e.push(`order ${p.order} không khớp tiền tố ${fm[1]} của tên file`);
      if (p.id !== `kaiwa-${lv}-${fm[2]}`) e.push(`id phải là "kaiwa-${lv}-${fm[2]}" (theo level và tên file)`);
    }
  }
  if (!(typeof p.id === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(p.id))) e.push('id phải là chữ thường/số/gạch ngang');
  else if (!p.id.startsWith(`kaiwa-${lv}-`)) e.push(`id phải bắt đầu bằng "kaiwa-${lv}-"`);

  for (const k of ['title', 'title_ja', 'title_ruby', 'scene_vi', 'role_vi', 'nguoi_bien_soan']) if (!str(p[k])) e.push(`${k} rỗng`);
  if (!STATUS.includes(p.trang_thai)) e.push('trang_thai phải là nhap hoặc duyet');
  if (str(p.title_ja) && str(p.title_ruby)) checkRuby(e, 'title_ruby', p.title_ja, p.title_ruby, level, kanjiLevels);

  checkSpeakers(e, p);
  checkTurns(e, p, level, kanjiLevels);
  return e;
}

/** Lỗi cả bộ: từng file + id duy nhất + order duy nhất mỗi level. Trả mảng "file: lỗi". */
export function validateKaiwaSet(files, kanjiLevels) {
  const errs = [];
  const seenId = new Map();
  const seenOrder = new Map();
  for (const f of files) {
    if (f.error) {
      errs.push(`${f.file}: ${f.error}`);
      continue;
    }
    for (const m of validateKaiwaScript(f.data, f.dirLevel, f.file, kanjiLevels)) errs.push(`${f.file}: ${m}`);
    const { id, level, order } = f.data ?? {};
    if (typeof id === 'string') {
      if (seenId.has(id)) errs.push(`${f.file}: id "${id}" trùng với ${seenId.get(id)}`);
      else seenId.set(id, f.file);
    }
    if (Number.isInteger(order) && level) {
      const key = `${level}#${order}`;
      if (seenOrder.has(key)) errs.push(`${f.file}: order ${order} (${level}) trùng với ${seenOrder.get(key)}`);
      else seenOrder.set(key, f.file);
    }
  }
  return errs;
}

/** Dòng kaiwa_scripts (đã NFC, sắp theo id). published = duyet, hoặc nháp khi includeDrafts. */
export function buildKaiwa(files, includeDrafts) {
  const rows = files.map((f) => {
    const p = nfcDeep(f.data);
    return {
      id: p.id,
      level: p.level,
      sort: p.order,
      title: p.title,
      title_ja: p.title_ja,
      title_ruby: p.title_ruby,
      scene_vi: p.scene_vi,
      role_vi: p.role_vi,
      speakers: p.speakers,
      turns: p.turns,
      published: p.trang_thai === 'duyet' || (includeDrafts && p.trang_thai === 'nhap'),
    };
  });
  return rows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
