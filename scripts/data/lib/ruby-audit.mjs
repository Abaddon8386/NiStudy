// Dò cách đọc furigana có thể sai (cú pháp `漢字[かな]`). Hàm thuần; chỉ buildDictionary/buildKanjiMap đọc dữ liệu đã parse.
// Kết quả: ok | A (gần chắc sai) | B (số đếm / mơ hồ, cần người xem) | C (không tra được).
import { decode } from './xml.mjs';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { readCsvObjects } from './csv.mjs';

const KANJI_RUN = /[\p{Script=Han}々〆ヶ]+$/u;
const KANJI = /[\p{Script=Han}々〆ヶ]/u;
const KANA_HEAD = /^[぀-ヿー]*/u;

export const k2h = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
export const stripVoicing = (s) => k2h(s).normalize('NFD').replace(/[\u3099\u309a]/g, '').normalize('NFC');

/** Tách chuỗi thành [{text}] / [{base, rt}] (cùng quy tắc với src/ui/ruby-parse.ts). */
export function tokenizeRuby(input) {
  const out = [];
  let plain = '';
  let i = 0;
  const flush = () => { if (plain) out.push({ text: plain }); plain = ''; };
  while (i < input.length) {
    const open = input.indexOf('[', i);
    if (open < 0) { plain += input.slice(i); break; }
    const close = input.indexOf(']', open + 1);
    const rt = close < 0 ? '' : input.slice(open + 1, close);
    const before = plain + input.slice(i, open);
    const m = KANJI_RUN.exec(before);
    if (close < 0 || !rt.trim() || rt.includes('[') || !m) { plain = before + '['; i = open + 1; continue; }
    plain = before.slice(0, before.length - m[0].length);
    flush();
    out.push({ base: m[0], rt });
    i = close + 1;
  }
  flush();
  return out;
}

// ---- biến âm ----
const VOICE = { か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご', さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ', た: 'だ', ち: 'ぢじ', つ: 'づず', て: 'で', と: 'ど', は: 'ばぱ', ひ: 'びぴ', ふ: 'ぶぷ', へ: 'べぺ', ほ: 'ぼぽ' };

/** Cách đọc gốc + biến âm thường gặp (rendaku/bán âm đầu, xúc âm cuối). */
export function variants(r) {
  const heads = new Set([r]);
  const c = r[0];
  if (VOICE[c]) for (const v of VOICE[c]) heads.add(v + r.slice(1));
  const out = new Set(heads);
  for (const h of heads) if (h.length > 1 && 'つくきちふ'.includes(h[h.length - 1])) out.add(h.slice(0, -1) + 'っ');
  return out;
}

// ---- từ điển ----
/** Thêm cặp (keb, reb) và phần "thân" (bỏ đuôi okurigana chung) vào dict: Map<chữ, Set<cách đọc hiragana>>. */
export function addPair(dict, keb, reb) {
  const r = k2h(reb);
  const put = (k, v) => { if (!dict.has(k)) dict.set(k, new Set()); dict.get(k).add(v); };
  put(keb, r);
  let k = keb, v = r;
  while (k.length > 1 && v.length > 1 && k.at(-1) === v.at(-1) && /[ぁ-ゟ]/.test(k.at(-1))) { k = k.slice(0, -1); v = v.slice(0, -1); }
  if (k !== keb && KANJI.test(k.at(-1))) put(k, v);
}

/** entries: [{ kebs: string[], rebs: [{ r, nokanji, restr: string[] }] }] */
export function buildDictionary(entries, dict = new Map()) {
  for (const e of entries) {
    for (const keb of e.kebs) {
      for (const rb of e.rebs) {
        if (rb.nokanji) continue;
        if (rb.restr?.length && !rb.restr.includes(keb)) continue;
        addPair(dict, keb, rb.r);
      }
    }
  }
  return dict;
}

/** Đọc JMdict_e.xml thô chỉ lấy keb/reb (nhẹ hơn parseJmdict). */
export function parseJmdictLean(xml) {
  const nfc = (s) => decode(s).normalize('NFC');
  const entries = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const b = m[1];
    const kebs = [...b.matchAll(/<keb>(.*?)<\/keb>/g)].map((x) => nfc(x[1]));
    if (!kebs.length) continue;
    const rebs = [...b.matchAll(/<r_ele>([\s\S]*?)<\/r_ele>/g)].map((x) => ({
      r: nfc(/<reb>(.*?)<\/reb>/.exec(x[1])[1]),
      nokanji: x[1].includes('<re_nokanji/>'),
      restr: [...x[1].matchAll(/<re_restr>(.*?)<\/re_restr>/g)].map((s) => nfc(s[1])),
    }));
    entries.push({ kebs, rebs });
  }
  return entries;
}

/** Map<kanji, Set<cách đọc hiragana>> từ KANJIDIC2 đã parse (parseKanjidic().map). */
export function buildKanjiMap(kdMap) {
  const out = new Map();
  for (const [lit, v] of kdMap) {
    const s = new Set();
    for (const o of v.on) s.add(k2h(o));
    for (const k of v.kun) {
      const base = k2h(k).replace(/^-/, '').replace(/-$/, '');
      s.add(base.split('.')[0]);
      s.add(base.replace('.', ''));
    }
    s.delete('');
    out.set(lit, s);
  }
  return out;
}

// ---- bảng số đếm / ngoại lệ ----
const NUM = { 一: ['いち', 'いっ'], 二: ['に'], 三: ['さん'], 四: ['よん', 'よ', 'し'], 五: ['ご'], 六: ['ろく', 'ろっ'], 七: ['なな', 'しち'], 八: ['はち', 'はっ'], 九: ['きゅう', 'く'], 十: ['じゅう', 'じゅっ', 'じっ'], 何: ['なん'] };
const SOKU = { 一: ['いっ'], 六: ['ろっ'], 八: ['はっ', 'はち'], 十: ['じゅっ', 'じっ'] };
// [chữ, thường, sau 一六八十, sau 三/何]
const COUNTERS = [['本', 'ほん', 'ぽん', 'ぼん'], ['杯', 'はい', 'ぱい', 'ばい'], ['匹', 'ひき', 'ぴき', 'びき'], ['分', 'ふん', 'ぷん', 'ぷん'], ['泊', 'はく', 'ぱく', 'ぱく'], ['回', 'かい', 'かい', 'かい'], ['階', 'かい', 'かい', 'がい'], ['個', 'こ', 'こ', 'こ'], ['冊', 'さつ', 'さつ', 'さつ'], ['歳', 'さい', 'さい', 'さい']];

/** Map<từ, {readings:Set, strict:boolean}>. strict = số đếm sinh theo quy tắc (không cho JMdict/biến âm cứu). */
export function buildTable() {
  const t = new Map();
  const add = (w, rs, strict) => t.set(w, { readings: new Set(rs), strict });
  for (const [c, plain, soku, nasal] of COUNTERS) {
    for (const [n, rs] of Object.entries(NUM)) {
      const out = [];
      for (const r of rs) {
        if (SOKU[n]) continue;
        out.push(r + (n === '三' || n === '何' ? nasal : plain));
      }
      if (SOKU[n]) for (const r of SOKU[n]) out.push(r + (r.endsWith('っ') ? soku : plain));
      add(n + c, out, true);
    }
  }
  const loose = {
    一日: ['ついたち', 'いちにち'], 二日: ['ふつか'], 三日: ['みっか'], 四日: ['よっか'], 五日: ['いつか'], 六日: ['むいか'], 七日: ['なのか'], 八日: ['ようか'], 九日: ['ここのか'], 十日: ['とおか'], 二十日: ['はつか'],
    一人: ['ひとり'], 二人: ['ふたり'], 三人: ['さんにん'], 四人: ['よにん'], 五人: ['ごにん'], 何人: ['なんにん'],
    二十歳: ['はたち'], 大人: ['おとな'], 今日: ['きょう', 'こんにち'], 明日: ['あした', 'あす', 'みょうにち'], 昨日: ['きのう', 'さくじつ'], 今朝: ['けさ'], 今年: ['ことし'],
    時計: ['とけい'], 眼鏡: ['めがね'], 上手: ['じょうず', 'うわて', 'かみて'], 下手: ['へた', 'したて', 'しもて'], 部屋: ['へや'], 果物: ['くだもの'], 一緒: ['いっしょ'],
  };
  for (const [w, rs] of Object.entries(loose)) add(w, rs, false);
  return t;
}

const isNumeralish = (x) => /^[何一二三四五六七八九十百千万]+/.test(x) && x.length <= 6;

// ---- kiểm tra ----
function pieceReadings(piece, prevChar, ctx) {
  const base = new Set(ctx.dict.get(piece) ?? []);
  if (piece.length === 1) {
    const ch = piece === '々' && prevChar ? prevChar : piece;
    for (const r of ctx.kanji.get(ch) ?? []) base.add(r);
    if (piece === '々' && prevChar) for (const r of ctx.dict.get(prevChar) ?? []) base.add(r);
  }
  const out = new Set();
  for (const r of base) for (const v of variants(r)) out.add(v);
  return out;
}

/** X (chuỗi kanji) có đọc được thành y bằng cách ghép từ JMdict / âm kanji (kèm biến âm) không. */
function canRead(X, y, ctx) {
  const memo = new Map();
  const go = (i, j) => {
    if (i === X.length) return j === y.length;
    const key = i * 100 + j;
    if (memo.has(key)) return memo.get(key);
    let ok = false;
    for (let k = i + 1; k <= X.length && !ok; k++) {
      const rs = pieceReadings(X.slice(i, k), i > 0 ? X[i - 1] : '', ctx);
      for (const r of rs) if (r && y.startsWith(r, j) && go(k, j + r.length)) { ok = true; break; }
    }
    memo.set(key, ok);
    return ok;
  };
  return go(0, 0);
}

function validReadings(X, ctx) {
  const s = new Set(ctx.dict.get(X) ?? []);
  if (X.length === 1) for (const r of ctx.kanji.get(X) ?? []) s.add(r);
  return [...s].sort();
}

/** Số đếm viết kana sau chữ có ruby: 何[なん]はく (đúng なんぱく). */
function kanaRemainder(X, y, T, ctx) {
  const exact = [], near = [];
  for (const [w, { readings }] of ctx.table) {
    if (w.length <= X.length || !w.startsWith(X)) continue;
    for (const R of readings) {
      if (!R.startsWith(y)) continue;
      const rest = R.slice(y.length);
      if (!rest) continue;
      const seg = T.slice(0, rest.length);
      if (seg === rest) exact.push(`${w} ${R}`);
      else if (seg.length === rest.length && stripVoicing(seg) === stripVoicing(rest)) near.push(`${w} ${R}`);
    }
  }
  return { exact, near };
}

/** Kiểm một đơn vị (X = chuỗi kanji, y = cách đọc, T = kana đứng ngay sau). */
export function checkUnit(X, yRaw, T, ctx) {
  const y = k2h(yRaw);
  const hit = ctx.table.get(X);
  if (hit) {
    if (hit.readings.has(y)) return { status: 'ok', valid: [...hit.readings] };
    if (!hit.strict && (ctx.dict.get(X)?.has(y) || canRead(X, y, ctx))) return { status: 'ok', valid: [...hit.readings] };
    return { status: 'A', valid: [...hit.readings], reason: 'bảng số đếm/ngoại lệ' };
  }
  const kr = kanaRemainder(X, y, T, ctx);
  if (kr.near.length && !kr.exact.length) return { status: 'A', valid: kr.near, reason: 'số đếm viết kana sai biến âm' };
  if (kr.near.length) return { status: 'B', valid: [...kr.exact, ...kr.near], reason: 'số đếm viết kana mơ hồ' };
  if (X.length > 1 && ctx.dict.has(X)) {
    const valid = validReadings(X, ctx);
    for (const r of valid) if (variants(r).has(y)) return { status: 'ok', valid };
    if (isNumeralish(X)) return { status: 'B', valid, reason: 'số/số đếm' };
    return { status: 'A', valid, reason: 'JMdict có từ này nhưng không có cách đọc đó' };
  }
  if (canRead(X, y, ctx)) return { status: 'ok', valid: validReadings(X, ctx) };
  const valid = validReadings(X, ctx);
  if (isNumeralish(X)) return { status: 'B', valid, reason: 'số/số đếm' };
  if (ctx.dict.has(X) || (X.length === 1 && ctx.kanji.has(X))) return { status: 'A', valid, reason: 'không khớp reb/âm nào' };
  return { status: 'C', valid, reason: 'không tra được' };
}

/**
 * Kiểm một chuỗi ruby. Trả [{ base, rt, after, segs, status, valid, reason }] (một mục cho cả cụm liền nhau
 * nếu cụm ghép khớp, ngược lại mỗi đoạn một mục).
 */
export function checkRuby(str, ctx) {
  const toks = tokenizeRuby(str);
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    if (!('base' in toks[i])) continue;
    let j = i;
    while (j + 1 < toks.length && 'base' in toks[j + 1]) j++;
    const run = toks.slice(i, j + 1);
    const nextText = toks[j + 1] && 'text' in toks[j + 1] ? KANA_HEAD.exec(toks[j + 1].text)[0].slice(0, 6) : '';
    const X = run.map((t) => t.base).join('');
    const y = run.map((t) => t.rt).join('');
    const whole = checkUnit(X, y, nextText, ctx);
    if (run.length === 1 || whole.status === 'ok' || (whole.status === 'A' && whole.reason !== 'JMdict có từ này nhưng không có cách đọc đó')) {
      out.push({ base: X, rt: y, after: nextText, segs: run.length, ...whole });
    } else {
      run.forEach((t, n) => {
        const after = n === run.length - 1 ? nextText : '';
        out.push({ base: t.base, rt: t.rt, after, segs: 1, ...checkUnit(t.base, t.rt, after, ctx) });
      });
    }
    i = j;
  }
  return out;
}

/** Duyệt mọi chuỗi trong JSON có dạng ruby; trả [{ path, text }]. */
export function collectRubyStrings(value, path = '', out = []) {
  if (typeof value === 'string') {
    if (/[\p{Script=Han}々]\[[^\]]+\]/u.test(value)) out.push({ path, text: value });
  } else if (Array.isArray(value)) value.forEach((v, i) => collectRubyStrings(v, `${path}[${i}]`, out));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) collectRubyStrings(v, path ? `${path}.${k}` : k, out);
  return out;
}

/** Chuỗi ruby trong data/vi/vocab-examples/<level>.csv (cột example_ruby). Dùng lại readCsvObjects. Trả [{ file, line, path, text }]; path = card_id. */
export function collectVocabExampleRuby(dir) {
  const out = [];
  if (!dir || !existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.csv')).sort()) {
    readCsvObjects(join(dir, f)).forEach((r, i) => {
      const text = r.example_ruby ?? '';
      if (/[\p{Script=Han}々]\[[^\]]+\]/u.test(text)) out.push({ file: `vocab-examples/${f}`, line: i + 2, path: r.card_id, text });
    });
  }
  return out;
}
