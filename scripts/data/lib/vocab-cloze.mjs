// Bộ từ nhiễu soạn sẵn cho câu điền từ (trắc nghiệm Đọc, thi thử "ngữ cảnh"):
// data/vi/vocab-cloze/<level>.csv -> kiểm định -> public/data/cloze-distractors.json { [card_id]: [d1, d2, d3] }.
// Quy tắc chọn ứng viên dùng chung với runtime qua src/lib/domain/cloze-core.ts.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { readCsvObjects } from './csv.mjs';
import { disallowedKanji } from './reading.mjs';
import {
  CLOZE_OPTION_COUNT,
  clozeSentence,
  endingClass,
  findClozeSlot,
  fitsClozeSentence,
  isClozeCandidate,
} from '../../../src/lib/domain/cloze-core.ts';

export const HEADER = ['card_id', 'word', 'd1', 'd2', 'd3', 'trang_thai', 'nguoi_bien_soan', 'ghi_chu'];
const LEVELS = ['N5', 'N4'];
const RANK = { N5: 0, N4: 1 };
const STATUS = ['nhap', 'duyet'];
const nfc = (s) => (s ?? '').normalize('NFC');
const squash = (s) => nfc(s).replace(/\s+/g, '');

/** Đọc mọi `<dir>/<level>.csv`. Trả [{ file, level, rows, header, error }]. */
export function loadVocabClozeFiles(dir) {
  const out = [];
  if (!dir || !existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.csv')).sort()) {
    const level = f.replace(/\.csv$/, '').toUpperCase();
    try {
      const rows = readCsvObjects(join(dir, f)).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, nfc(v).trim()])));
      out.push({ file: f, level, rows, header: rows.length ? Object.keys(rows[0]) : HEADER });
    } catch (e) {
      out.push({ file: f, level, rows: [], error: `CSV không đọc được: ${e.message}` });
    }
  }
  return out;
}

/**
 * Câu cloze dùng được của một từ: `{ slot, sentence, plain }` hoặc null.
 * `v` = { word, example_ja } với example_ja dạng ruby `漢字[かな]`.
 */
export function clozeOf(v) {
  if (!v?.example_ja || !v.word) return null;
  const slot = findClozeSlot(v.example_ja, v.word);
  if (!slot) return null;
  return { slot, ...clozeSentence(slot) };
}

/** Chỉ mục từ vựng theo chữ: Map(word NFC bỏ khoảng trắng -> [vocab]). */
function indexByWord(vocabList) {
  const m = new Map();
  for (const v of vocabList) {
    const k = squash(v.word);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(v);
  }
  return m;
}

/**
 * Lỗi của một dòng. `ctx` = { byId: Map(card_id -> vocab có example_ja), byWord, kanjiLevels }.
 * vocab = { card_id, level, word, reading, example_ja? }.
 */
export function validateVocabCloze(row, ctx) {
  const e = [];
  if (!STATUS.includes(row.trang_thai)) e.push('trang_thai phải là nhap hoặc duyet');
  if (!row.nguoi_bien_soan?.trim()) e.push('nguoi_bien_soan rỗng');
  const v = ctx.byId.get(row.card_id);
  if (!v) return [...e, 'card_id không có trong vocab'];
  const cz = clozeOf(v);
  if (!cz) return [...e, 'từ không có câu điền từ dùng được (findClozeSlot trả null)'];
  const word = squash(row.word);
  if (word !== squash(v.word)) e.push(`word "${row.word}" không khớp từ của thẻ "${v.word}"`);
  const ds = [row.d1, row.d2, row.d3].map((x) => nfc(x ?? '').trim());
  if (ds.some((d) => d === '')) return [...e, 'd1..d3 phải đủ 3 từ'];
  if (new Set(ds).size !== ds.length) e.push('d1..d3 trùng nhau');
  const cls = endingClass(v.word);
  for (const d of ds) {
    const tag = `"${d}"`;
    if (squash(d) === word) {
      e.push(`${tag} trùng word`);
      continue;
    }
    const entries = (ctx.byWord.get(squash(d)) ?? []).filter((p) => RANK[p.level] <= RANK[v.level]);
    if (!entries.length) {
      e.push(`${tag} không phải từ vựng ${v.level} hoặc thấp hơn trong dữ liệu`);
      continue;
    }
    // Chỉ cần một mục khớp đủ điều kiện (cùng chữ có thể là nhiều mục JMdict).
    const ok = entries.filter((p) => isClozeCandidate({ id: v.card_id, level: p.level, reading: v.reading }, { id: p.card_id, level: p.level, reading: p.reading }));
    if (!ok.length) {
      e.push(`${tag} đồng âm với từ đích (cùng cách đọc ${v.reading})`);
      continue;
    }
    if (endingClass(d) !== cls) e.push(`${tag} khác dạng đuôi với "${v.word}" (${endingClass(d)} ≠ ${cls})`);
    if (!fitsClozeSentence(d, cz.plain)) e.push(`${tag} đã nằm trong câu`);
    const bad = disallowedKanji(d, v.level, ctx.kanjiLevels);
    if (bad.length) e.push(`${tag} có kanji ngoài cấp ${v.level}: ${bad.join('')}`);
  }
  return e;
}

/**
 * Kiểm cả tập. `vocabList` = [{ card_id, level, word, reading }]; `exampleMap` = Map(card_id -> { ja }).
 * File thuộc cấp không có trong `vocabList` bị bỏ qua. Trả mảng lỗi "<file> <card_id>: <lỗi>".
 */
export function validateVocabClozeSet(files, vocabList, exampleMap, kanjiLevels) {
  const errors = [];
  const full = vocabList.map((v) => ({ ...v, example_ja: exampleMap.get(v.card_id)?.ja ?? null }));
  const ctx = { byId: new Map(full.map((v) => [v.card_id, v])), byWord: indexByWord(full), kanjiLevels };
  const levels = new Set(vocabList.map((v) => v.level));
  const seen = new Set();
  for (const f of files) {
    if (f.error) {
      errors.push(`${f.file}: ${f.error}`);
      continue;
    }
    if (!LEVELS.includes(f.level)) {
      errors.push(`${f.file}: tên file phải là n5.csv hoặc n4.csv`);
      continue;
    }
    if (!levels.has(f.level)) continue;
    const miss = HEADER.filter((h) => !f.header.includes(h));
    if (miss.length) {
      errors.push(`${f.file}: thiếu cột ${miss.join(', ')}`);
      continue;
    }
    for (const r of f.rows) {
      const tag = `${f.file} ${r.card_id || '(trống)'}`;
      const v = ctx.byId.get(r.card_id);
      if (v && v.level !== f.level) errors.push(`${tag}: thẻ thuộc ${v.level}, không phải ${f.level}`);
      if (seen.has(r.card_id)) errors.push(`${tag}: trùng dòng`);
      seen.add(r.card_id);
      for (const m of validateVocabCloze(r, ctx)) errors.push(`${tag}: ${m}`);
    }
  }
  return errors;
}

/** Object card_id -> [d1, d2, d3] cho các dòng được đưa vào build (duyet; thêm nhap khi includeDrafts), sắp theo card_id. */
export function buildClozeDistractorMap(files, includeDrafts) {
  const m = {};
  for (const f of files) {
    for (const r of f.rows ?? []) {
      if (r.trang_thai === 'duyet' || (includeDrafts && r.trang_thai === 'nhap')) m[r.card_id] = [r.d1, r.d2, r.d3].map((x) => nfc(x).trim());
    }
  }
  return Object.fromEntries(Object.keys(m).sort().map((k) => [k, m[k]]));
}

/**
 * Ứng viên nhiễu cho một từ: cùng cấp, cùng dạng đuôi, khác cách đọc, chưa nằm trong câu, không kanji ngoài cấp;
 * bỏ trùng chữ. Xếp theo cùng loại chữ và độ dài gần từ đích, rồi theo thứ tự ổn định (băm). Trả [{ word, meaning_vi }].
 */
export function clozeCandidates(v, vocabList, kanjiLevels, limit = 15) {
  const cz = clozeOf(v);
  if (!cz) return [];
  const cls = endingClass(v.word);
  const seen = new Set([squash(v.word)]);
  const out = [];
  for (const p of vocabList) {
    const w = nfc(p.word).trim();
    if (!isClozeCandidate({ id: v.card_id, level: v.level, reading: v.reading }, { id: p.card_id, level: p.level, reading: p.reading })) continue;
    if (endingClass(w) !== cls || !fitsClozeSentence(w, cz.plain) || seen.has(squash(w))) continue;
    if (disallowedKanji(w, v.level, kanjiLevels).length) continue;
    seen.add(squash(w));
    out.push({ word: w, meaning_vi: p.meaning_vi ?? '' });
  }
  const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)) >>> 0, 7);
  const len = [...squash(v.word)].length;
  const han = (w) => /[\p{Script=Han}々]/u.test(w);
  // Ưu tiên cùng loại chữ (có kanji / toàn kana) rồi độ dài gần.
  const score = (c) => (han(c.word) === han(v.word) ? 0 : 10) + Math.abs([...squash(c.word)].length - len);
  out.sort((a, b) => score(a) - score(b) || hash(v.card_id + a.word) - hash(v.card_id + b.word));
  return out.slice(0, limit);
}

export { CLOZE_OPTION_COUNT };
