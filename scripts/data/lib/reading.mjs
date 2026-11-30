// Đọc hiểu: đọc data/vi/reading/<level>/<NN>-<slug>.json, kiểm định dạng, dựng dòng reading_passages.
// Đặc tả: bài nguồn theo mục 1 của reading-spec. Không thêm dependency; hàm thuần ngoài loadReadingFiles/loadKanjiLevels.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { readCsvObjects } from './csv.mjs';
import { nfcDeep, rubyMatches } from './grammar.mjs';

const LEVELS = ['N5', 'N4'];
const STATUS = ['nhap', 'duyet'];
const KEYS = ['id', 'level', 'order', 'title', 'title_ja', 'title_ruby', 'topic', 'paragraphs', 'glossary', 'questions', 'trang_thai', 'nguoi_bien_soan'];
const SENTENCES = { N5: [4, 10], N4: [8, 16] };
const HAN = /[\p{Script=Han}々]/u;
const HAN_RUN = /[\p{Script=Han}々]+/gu;
const KANA_ONLY = /^[぀-ゟ゠-ヿー]+$/u;
const MARK = '\u0001';

const str = (v) => typeof v === 'string' && v.trim() !== '';

/** Đọc mọi file `<dir>/<level>/*.json`. Trả [{ file, dirLevel, data, error }]. */
export function loadReadingFiles(dir) {
  const out = [];
  if (!dir || !existsSync(dir)) return out;
  for (const lv of readdirSync(dir).sort()) {
    const sub = join(dir, lv);
    if (!statSync(sub).isDirectory()) continue;
    for (const f of readdirSync(sub).filter((x) => x.endsWith('.json')).sort()) {
      const file = `${lv}/${f}`;
      try {
        const text = readFileSync(join(sub, f), 'utf8').replace(/^﻿/, '');
        out.push({ file, dirLevel: lv.toUpperCase(), data: JSON.parse(text) });
      } catch (e) {
        out.push({ file, dirLevel: lv.toUpperCase(), data: null, error: `JSON không đọc được: ${e.message}` });
      }
    }
  }
  return out;
}

/** Map chữ kanji -> cấp ('N5'|'N4') từ data/vi/kanji.csv (cột card_id dạng `kanji:本`, cột level). */
export function loadKanjiLevels(csvPath) {
  const m = new Map();
  for (const r of readCsvObjects(csvPath)) {
    const ch = (r.card_id ?? '').normalize('NFC').replace(/^kanji:/, '');
    if (ch) m.set(ch, r.level);
  }
  return m;
}

/** Chữ kanji trong `text` không được phép ở cấp `level` (N5: chỉ N5; N4: N5 + N4). Trả mảng chữ duy nhất. */
export function disallowedKanji(text, level, kanjiLevels) {
  const ok = level === 'N5' ? ['N5'] : ['N5', 'N4'];
  const bad = new Set();
  for (const ch of text) if (HAN.test(ch) && !ok.includes(kanjiLevels.get(ch))) bad.add(ch);
  return [...bad];
}

/** Lỗi ruby ngoài việc khớp ja: mỗi cụm kanji phải có [kana] ngay sau; nội dung [...] là kana. */
function rubyShapeErrors(ruby) {
  const e = [];
  for (const m of ruby.matchAll(/\[([^\]]*)\]/g)) if (!KANA_ONLY.test(m[1])) e.push(`nội dung [${m[1]}] không phải kana`);
  const masked = ruby.replace(/\[[^\]]*\]/g, MARK);
  for (const m of masked.matchAll(HAN_RUN)) {
    if (masked[m.index + m[0].length] !== MARK) e.push(`cụm kanji "${m[0]}" thiếu [kana] ngay sau`);
  }
  return e;
}

/** Tùy chọn mặc định (bài đọc); bài nghe truyền bản khác (listening.mjs). */
const READING_MODE = { idPrefix: '', keys: [], sentences: SENTENCES, extra: null };

/** Kiểm một cặp ja/ruby; đẩy lỗi vào `e` với nhãn `w`. */
export function checkRuby(e, w, ja, ruby, level, kanjiLevels) {
  if (!str(ja) || !str(ruby)) {
    e.push(`${w}: thiếu ja/ruby`);
    return;
  }
  if (!rubyMatches(ja, ruby)) e.push(`${w}: ruby bỏ [...] không khớp ja`);
  for (const m of rubyShapeErrors(ruby)) e.push(`${w}: ${m}`);
  const bad = disallowedKanji(ja, level, kanjiLevels);
  if (bad.length) e.push(`${w}: kanji ngoài cấp ${level}: ${bad.join('')}`);
}

/** Lỗi của một bài (mảng chuỗi, rỗng nếu hợp lệ). `file` dạng "n5/01-slug.json" để kiểm id/order theo tên file. */
export function validateReadingPassage(p, dirLevel, file, kanjiLevels, mode = READING_MODE) {
  const e = [];
  if (!p || typeof p !== 'object' || Array.isArray(p)) return ['không phải đối tượng JSON'];
  for (const k of [...KEYS, ...mode.keys]) if (!(k in p)) e.push(`thiếu khóa "${k}"`);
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
      if (p.id !== `${mode.idPrefix}${lv}-${fm[2]}`) e.push(`id phải là "${mode.idPrefix}${lv}-${fm[2]}" (theo level và tên file)`);
    }
  }
  if (!(typeof p.id === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(p.id))) e.push('id phải là chữ thường/số/gạch ngang');
  else if (!p.id.startsWith(`${mode.idPrefix}${lv}-`)) e.push(`id phải bắt đầu bằng "${mode.idPrefix}${lv}-"`);

  for (const k of ['title', 'title_ja', 'title_ruby', 'topic', 'nguoi_bien_soan']) if (!str(p[k])) e.push(`${k} rỗng`);
  if (!STATUS.includes(p.trang_thai)) e.push('trang_thai phải là nhap hoặc duyet');
  if (str(p.title_ja) && str(p.title_ruby)) checkRuby(e, 'title_ruby', p.title_ja, p.title_ruby, level, kanjiLevels);

  // đoạn văn
  if (!Array.isArray(p.paragraphs) || p.paragraphs.length < 1 || p.paragraphs.length > 4) e.push('paragraphs phải có 1–4 đoạn');
  else {
    let total = 0;
    p.paragraphs.forEach((para, i) => {
      if (!Array.isArray(para) || para.length === 0) {
        e.push(`paragraphs[${i}] phải là mảng câu không rỗng`);
        return;
      }
      para.forEach((s, j) => {
        total++;
        const w = `paragraphs[${i}][${j}]`;
        if (!s || typeof s !== 'object') e.push(`${w} không phải đối tượng`);
        else {
          checkRuby(e, w, s.ja, s.ruby, level, kanjiLevels);
          if (!str(s.vi)) e.push(`${w}.vi rỗng`);
        }
      });
    });
    const [lo, hi] = mode.sentences[level];
    if (total < lo || total > hi) e.push(`tổng số câu ${total} ngoài khoảng ${lo}–${hi} của ${level}`);
  }

  // từ vựng
  if (!Array.isArray(p.glossary) || p.glossary.length < 3 || p.glossary.length > 10) e.push('glossary phải có 3–10 mục');
  else
    p.glossary.forEach((g, i) => {
      if (!g || !str(g.word) || !str(g.reading) || !str(g.vi)) e.push(`glossary[${i}] thiếu word/reading/vi`);
      else {
        const bad = disallowedKanji(g.word, level, kanjiLevels);
        if (bad.length) e.push(`glossary[${i}].word: kanji ngoài cấp ${level}: ${bad.join('')}`);
      }
    });

  // câu hỏi
  if (!Array.isArray(p.questions) || p.questions.length !== 3) e.push('questions phải có đúng 3 câu');
  else
    p.questions.forEach((q, i) => {
      const w = `questions[${i}]`;
      if (!q || typeof q !== 'object') {
        e.push(`${w} không phải đối tượng`);
        return;
      }
      checkRuby(e, `${w}.prompt_ruby`, q.prompt_ja, q.prompt_ruby, level, kanjiLevels);
      if (!str(q.prompt_vi)) e.push(`${w}.prompt_vi rỗng`);
      if (!str(q.explain_vi)) e.push(`${w}.explain_vi rỗng`);
      const okArr = (a) => Array.isArray(a) && a.length === 4 && a.every(str);
      if (!okArr(q.choices)) e.push(`${w}.choices phải là 4 chuỗi không rỗng`);
      else {
        if (new Set(q.choices).size !== 4) e.push(`${w}.choices có mục trùng nhau`);
        if (q.choices.some((c) => HAN.test(c))) e.push(`${w}.choices không được chứa kanji`);
      }
      if (!okArr(q.choices_vi)) e.push(`${w}.choices_vi phải là 4 chuỗi không rỗng`);
      if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3)) e.push(`${w}.answer phải là số nguyên 0..3`);
    });
  if (mode.extra) mode.extra(e, p, level);
  return e;
}

/** Lỗi cả bộ: từng file + id duy nhất + order duy nhất mỗi level. Trả mảng "file: lỗi". */
export function validateReadingSet(files, kanjiLevels, mode = READING_MODE) {
  const errs = [];
  const seenId = new Map();
  const seenOrder = new Map();
  for (const f of files) {
    if (f.error) {
      errs.push(`${f.file}: ${f.error}`);
      continue;
    }
    for (const m of validateReadingPassage(f.data, f.dirLevel, f.file, kanjiLevels, mode)) errs.push(`${f.file}: ${m}`);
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

/** Dòng reading_passages (đã NFC, sắp theo id). published = duyet, hoặc nháp khi includeDrafts. */
export function buildReading(files, includeDrafts) {
  const rows = files.map((f) => {
    const p = nfcDeep(f.data);
    return {
      id: p.id,
      level: p.level,
      sort: p.order,
      title: p.title,
      title_ja: p.title_ja,
      title_ruby: p.title_ruby,
      topic: p.topic,
      kind: 'reading',
      scene_vi: null,
      speakers: [],
      paragraphs: p.paragraphs,
      glossary: p.glossary,
      questions: p.questions,
      published: p.trang_thai === 'duyet' || (includeDrafts && p.trang_thai === 'nhap'),
    };
  });
  return rows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
