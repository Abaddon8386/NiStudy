// Câu ví dụ cho từ vựng: đọc data/vi/vocab-examples/<level>.csv, kiểm định, dựng map card_id -> { ja, vi }.
// `example_ja` trong build là chuỗi ruby `漢字[かな]` (cùng markup với ngữ pháp), `tatoeba_id` luôn null.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { readCsvObjects } from './csv.mjs';
import { disallowedKanji } from './reading.mjs';

export const HEADER = ['card_id', 'example_ruby', 'example_vi', 'ghi_chu', 'nguoi_bien_soan', 'trang_thai'];
const LEVELS = ['N5', 'N4'];
const STATUS = ['nhap', 'duyet'];
const HAN = /[\p{Script=Han}々]/u;
const HAN_RUN = /[\p{Script=Han}々]+/gu;
const KANA_ONLY = /^[぀-ゟ゠-ヿー]+$/u;
const ENDINGS = ['。', '？', '！'];
const MARK = '\u0001';
const nfc = (s) => (s ?? '').normalize('NFC');
const squash = (s) => s.replace(/\s+/g, '');
const stripRuby = (s) => s.replace(/\[[^\]]*\]/g, '');

/** Đọc mọi `<dir>/<level>.csv`. Trả [{ file, level, rows, error }] (level suy từ tên file). */
export function loadVocabExampleFiles(dir) {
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

/** Lỗi ruby: mỗi cụm Hán phải có [kana] ngay sau; nội dung [...] là kana. */
function rubyShapeErrors(ruby) {
  const e = [];
  const open = (ruby.match(/\[/g) ?? []).length;
  const close = (ruby.match(/\]/g) ?? []).length;
  if (open !== close) e.push('ngoặc [ ] không cân');
  for (const m of ruby.matchAll(/\[([^\]]*)\]/g)) if (!KANA_ONLY.test(m[1])) e.push(`nội dung [${m[1]}] không phải kana`);
  const masked = ruby.replace(/\[[^\]]*\]/g, MARK);
  for (const m of masked.matchAll(HAN_RUN)) {
    if (masked[m.index + m[0].length] !== MARK) e.push(`cụm Hán "${m[0]}" thiếu [kana] ngay sau`);
  }
  return e;
}

/** Từ đích có trong câu không (word, reading, hoặc thân từ = word bỏ ký tự cuối khi word có chữ Hán, dài >= 2, kết thúc bằng kana). */
export function containsTarget(plain, word, reading) {
  const s = squash(nfc(plain));
  const w = squash(nfc(word));
  const r = squash(nfc(reading));
  if (w && s.includes(w)) return true;
  if (r && s.includes(r)) return true;
  if (w.length >= 2 && HAN.test(w) && !HAN.test(w.at(-1))) return s.includes(w.slice(0, -1));
  // Động từ viết toàn kana được chia (かける → かけます, ある → あります, する → します).
  if (!HAN.test(w)) return kanaVerbForms(w).some((f) => s.includes(f));
  return false;
}

const HONORIFIC = new Set(["いらっしゃる", "くださる", "なさる", "おっしゃる", "ござる"]);
const U_TO_I = { う: "い", く: "き", ぐ: "ぎ", す: "し", つ: "ち", ぬ: "に", ぶ: "び", む: "み", る: "り" };
/** Dạng chia (thân ます, て/た) của động từ kana; chỉ trả dạng dài >= 2 để tránh khớp lỏng. */
function kanaVerbForms(w) {
  if (w === "する") return ["しま", "した", "して", "しな"];
  if (w === "くる") return ["きま", "きた", "きて", "こな"];
  const last = w.at(-1);
  if (!(last in U_TO_I) || w.length < 2) return [];
  const stem = w.slice(0, -1);
  const forms = [`${stem}${U_TO_I[last]}ま`];
  // Động từ kính ngữ: いらっしゃる → いらっしゃいます, くださる → くださいました.
  if (HONORIFIC.has(w)) forms.push(`${stem}いま`);
  if (last === "る") forms.push(`${stem}ま`, `${stem}て`, `${stem}た`, `${stem}な`);
  return forms.filter((f) => f.length >= 2);
}

/** Lỗi của một dòng ví dụ (mảng chuỗi). `vocab` = { word, reading, level }. */
export function validateVocabExample(row, vocab, kanjiLevels) {
  const e = [];
  const ruby = nfc(row.example_ruby).trim();
  const vi = nfc(row.example_vi).trim();
  if (!STATUS.includes(row.trang_thai)) e.push('trang_thai phải là nhap hoặc duyet');
  if (!row.nguoi_bien_soan?.trim()) e.push('nguoi_bien_soan rỗng');
  if (!ruby) return [...e, 'example_ruby rỗng'];
  const shape = rubyShapeErrors(ruby);
  e.push(...shape);
  const plain = stripRuby(ruby);
  const compact = squash(plain);
  // Chữ Hán trong chính word được phép dù ngoài cấp.
  const own = new Set([...nfc(vocab.word)].filter((c) => HAN.test(c)));
  const bad = disallowedKanji(plain, vocab.level, kanjiLevels).filter((c) => !own.has(c));
  if (bad.length) e.push(`kanji ngoài cấp ${vocab.level}: ${bad.join('')}`);
  if (!containsTarget(plain, vocab.word, vocab.reading)) e.push(`câu không chứa từ đích (${vocab.word} / ${vocab.reading})`);
  if (!ENDINGS.some((c) => compact.endsWith(c))) e.push('câu phải kết thúc bằng 。 ？ hoặc ！');
  const len = [...compact].length;
  if (len < 4 || len > 40) e.push(`độ dài ${len} ký tự (cần 4–40, không tính khoảng trắng và furigana)`);
  if (!vi) e.push('example_vi rỗng');
  else if ([...vi].length > 120) e.push(`example_vi dài ${[...vi].length} ký tự (tối đa 120)`);
  return e;
}

/**
 * Kiểm cả tập. `vocabList` = [{ card_id, level, word, reading }] của các cấp đang build.
 * File thuộc cấp không có trong `vocabList` bị bỏ qua. Trả mảng lỗi dạng "<file> <card_id>: <lỗi>".
 */
export function validateVocabExampleSet(files, vocabList, kanjiLevels) {
  const errors = [];
  const byId = new Map(vocabList.map((v) => [v.card_id, v]));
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
      const v = byId.get(r.card_id);
      if (!v) {
        errors.push(`${tag}: card_id không có trong vocab`);
        continue;
      }
      if (v.level !== f.level) errors.push(`${tag}: thẻ thuộc ${v.level}, không phải ${f.level}`);
      if (seen.has(r.card_id)) errors.push(`${tag}: trùng dòng`);
      seen.add(r.card_id);
      for (const m of validateVocabExample(r, v, kanjiLevels)) errors.push(`${tag}: ${m}`);
    }
  }
  return errors;
}

/** Map card_id -> { ja, vi, trang_thai } cho các dòng được đưa vào build (duyet; thêm nhap khi includeDrafts). */
export function buildVocabExampleMap(files, includeDrafts) {
  const m = new Map();
  for (const f of files) {
    for (const r of f.rows ?? []) {
      if (r.trang_thai === 'duyet' || (includeDrafts && r.trang_thai === 'nhap')) {
        m.set(r.card_id, { ja: nfc(r.example_ruby).trim(), vi: nfc(r.example_vi).trim() });
      }
    }
  }
  return m;
}
