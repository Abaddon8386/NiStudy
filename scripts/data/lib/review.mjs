// Duyệt nội dung nháp: liệt kê và đổi trạng thái nhap/duyet ngay trong file nguồn data/vi.
// Lõi thuần Node (không phụ thuộc Next); thư mục gốc dữ liệu là tham số để test dùng thư mục tạm.
// CSV: đọc/ghi bằng csv.mjs, giữ thứ tự dòng, ghi nguyên tử. JSON: chỉ sửa văn bản hai giá trị
// (trang_thai, nguoi_bien_soan) để diff nhỏ; không bao giờ nhận đường dẫn từ bên ngoài.
import { existsSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { parseCsv, readCsvObjects, toCsv } from './csv.mjs';
import { loadGrammarFiles } from './grammar.mjs';
import { loadReadingFiles } from './reading.mjs';

export const KINDS = ['kanji', 'vocab', 'grammar', 'reading', 'listening', 'kaiwa'];
export const STATUSES = ['nhap', 'duyet'];
export const DRAFT_NOTE = 'nháp tự động, chờ tác giả duyệt';
export const MAX_TEXT = 200;

const CSV_KINDS = { kanji: 'kanji.csv', vocab: 'vocab.csv' };
const CSV_EDITABLE = { kanji: ['meaning_vi', 'han_viet_main', 'ghi_chu'], vocab: ['meaning_vi', 'ghi_chu'] };
const JSON_LOADERS = { grammar: loadGrammarFiles, reading: loadReadingFiles, listening: loadReadingFiles, kaiwa: loadReadingFiles };

/** Lỗi có mã: bad-input (400), not-found (404), conflict (409). */
export class ReviewError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ReviewError';
    this.code = code;
  }
}

/** Ngày dạng DD/MM/YYYY theo giờ máy. */
export function formatDateVi(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Ghi chú người biên soạn sau khi duyệt (không nối trùng). */
export function approvedNote(note, today) {
  const tag = `tác giả duyệt ${today}`;
  if (note.includes(DRAFT_NOTE)) return note.replace(DRAFT_NOTE, tag);
  if (note.includes(tag)) return note;
  return note.trim() === '' ? tag : `${note}; ${tag}`;
}

function checkKind(kind) {
  if (!KINDS.includes(kind)) throw new ReviewError('bad-input', 'Loại nội dung không hợp lệ.');
}

function readJsonRaw(path) {
  const raw = readFileSync(path, 'utf8');
  const bom = raw.charCodeAt(0) === 0xfeff;
  return { text: bom ? raw.slice(1) : raw, bom };
}

/** [{ file: 'lv/ten.json', abs, data }] của một loại JSON; bỏ file hỏng. */
function jsonEntries(root, kind) {
  const dir = join(root, kind);
  return JSON_LOADERS[kind](dir)
    .filter((f) => f.data && typeof f.data === 'object')
    .map((f) => ({ file: f.file, abs: join(dir, f.file), data: f.data }));
}

function csvItem(kind, row) {
  return { kind, id: row.card_id, level: row.level, status: row.trang_thai, fields: row };
}

function jsonItem(kind, e) {
  return {
    kind,
    id: String(e.data.id),
    level: String(e.data.level ?? ''),
    status: String(e.data.trang_thai ?? ''),
    order: e.data.order,
    file: `data/vi/${kind}/${e.file}`,
    note: e.data.nguoi_bien_soan ?? '',
    data: e.data,
  };
}

/** Liệt kê mục của một loại. */
export function listItems(root, kind) {
  checkKind(kind);
  if (kind in CSV_KINDS) {
    const p = join(root, CSV_KINDS[kind]);
    return existsSync(p) ? readCsvObjects(p).map((r) => csvItem(kind, r)) : [];
  }
  return jsonEntries(root, kind)
    .map((e) => jsonItem(kind, e))
    .sort((a, b) => (a.level > b.level ? -1 : a.level < b.level ? 1 : (a.order ?? 0) - (b.order ?? 0)));
}

/** { kind: { total, approved } } cho cả sáu loại. */
export function countItems(root) {
  const out = {};
  for (const k of KINDS) {
    const items = listItems(root, k);
    out[k] = { total: items.length, approved: items.filter((i) => i.status === 'duyet').length };
  }
  return out;
}

/** Ghi nguyên tử: ghi `.tmp` cùng thư mục rồi đổi tên. `verify(tmpPath)` ném lỗi thì xóa tmp và không đổi file. */
function atomicWrite(path, content, verify) {
  const tmp = `${path}.tmp`;
  try {
    writeFileSync(tmp, content, 'utf8');
    verify?.(tmp);
    renameSync(tmp, path);
  } catch (e) {
    try {
      unlinkSync(tmp);
    } catch {
      /* tmp có thể chưa tạo */
    }
    throw e;
  }
}

function cleanText(label, v, { required }) {
  if (typeof v !== 'string') throw new ReviewError('bad-input', `${label} phải là chuỗi.`);
  const s = v.normalize('NFC').trim();
  if (/[\r\n\0]/.test(s)) throw new ReviewError('bad-input', `${label} không được xuống dòng.`);
  if (s.length > MAX_TEXT) throw new ReviewError('bad-input', `${label} dài quá ${MAX_TEXT} ký tự.`);
  if (required && s === '') throw new ReviewError('bad-input', `${label} không được để trống.`);
  return s;
}

function updateCsv(root, kind, id, patch, today) {
  const path = join(root, CSV_KINDS[kind]);
  if (!existsSync(path)) throw new ReviewError('not-found', 'Không tìm thấy file dữ liệu.');
  const raw = readFileSync(path, 'utf8');
  const bom = raw.charCodeAt(0) === 0xfeff;
  const crlf = raw.includes('\r\n');
  const header = parseCsv(raw)[0];
  const rows = readCsvObjects(path);
  const idx = rows.findIndex((r) => r.card_id === id);
  if (idx < 0) throw new ReviewError('not-found', 'Không tìm thấy mục.');

  const allowed = CSV_EDITABLE[kind];
  for (const k of Object.keys(patch)) {
    if (k !== 'trang_thai' && !allowed.includes(k)) throw new ReviewError('bad-input', `Không được sửa trường ${k} của loại ${kind}.`);
  }
  const before = rows[idx];
  const next = { ...before };
  const newStatus = patch.trang_thai ?? before.trang_thai;
  if (!STATUSES.includes(newStatus)) throw new ReviewError('bad-input', 'Trạng thái phải là nhap hoặc duyet.');

  if (patch.meaning_vi !== undefined) next.meaning_vi = cleanText('Nghĩa', patch.meaning_vi, { required: false });
  if (patch.han_viet_main !== undefined) next.han_viet_main = cleanText('Âm Hán Việt', patch.han_viet_main, { required: true });
  if (patch.ghi_chu !== undefined) next.ghi_chu = cleanText('Ghi chú', patch.ghi_chu, { required: false });
  if (newStatus === 'duyet' && next.meaning_vi.trim() === '') throw new ReviewError('bad-input', 'Nghĩa không được để trống khi duyệt.');

  next.trang_thai = newStatus;
  if (newStatus === 'duyet' && before.trang_thai !== 'duyet') next.nguoi_bien_soan = approvedNote(before.nguoi_bien_soan, today);

  const out = rows.map((r, i) => (i === idx ? next : r));
  let text = toCsv(header, out);
  if (crlf) text = text.replace(/\n/g, '\r\n');
  if (bom) text = '﻿' + text;
  atomicWrite(path, text, (tmp) => {
    const back = readCsvObjects(tmp);
    const ok = back.length === rows.length && back.every((r, i) => isDeepStrictEqual(r, out[i]));
    if (!ok) throw new ReviewError('conflict', 'Kiểm tra lại sau khi ghi không khớp; không đổi file.');
  });
  return csvItem(kind, next);
}

function escapeJsonString(s) {
  return JSON.stringify(s);
}

function updateJson(root, kind, id, patch, today) {
  for (const k of Object.keys(patch)) {
    if (k !== 'trang_thai') throw new ReviewError('bad-input', 'Nội dung JSON chỉ cho đổi trạng thái; sửa nội dung bằng editor.');
  }
  const status = patch.trang_thai;
  if (!STATUSES.includes(status)) throw new ReviewError('bad-input', 'Trạng thái phải là nhap hoặc duyet.');

  const hits = jsonEntries(root, kind).filter((e) => String(e.data.id) === id);
  if (hits.length === 0) throw new ReviewError('not-found', 'Không tìm thấy mục.');
  if (hits.length > 1) throw new ReviewError('conflict', 'Có nhiều file cùng id.');
  const e = hits[0];

  const { text, bom } = readJsonRaw(e.abs);
  const statusRe = /"trang_thai"(\s*:\s*)"(nhap|duyet)"/g;
  if ((text.match(statusRe) ?? []).length !== 1) throw new ReviewError('conflict', 'File không có đúng một trường trang_thai; sửa tay.');
  const noteRe = /"nguoi_bien_soan"(\s*:\s*)"((?:[^"\\]|\\.)*)"/g;
  const noteHits = text.match(noteRe) ?? [];
  if (noteHits.length > 1) throw new ReviewError('conflict', 'File có nhiều trường nguoi_bien_soan; sửa tay.');

  let out = text.replace(statusRe, (_m, sep) => `"trang_thai"${sep}"${status}"`);
  const wasStatus = e.data.trang_thai;
  if (status === 'duyet' && wasStatus !== 'duyet' && noteHits.length === 1) {
    out = out.replace(noteRe, (_m, sep, body) => {
      const cur = JSON.parse(`"${body}"`);
      return `"nguoi_bien_soan"${sep}${escapeJsonString(approvedNote(cur, today))}`;
    });
  }

  const expected = { ...e.data, trang_thai: status };
  if (status === 'duyet' && wasStatus !== 'duyet' && noteHits.length === 1) expected.nguoi_bien_soan = approvedNote(e.data.nguoi_bien_soan, today);
  let parsed;
  try {
    parsed = JSON.parse(out);
  } catch {
    throw new ReviewError('conflict', 'Kết quả sửa không phải JSON hợp lệ; không ghi.');
  }
  if (!isDeepStrictEqual(parsed, expected)) throw new ReviewError('conflict', 'Kết quả sửa làm đổi trường khác; không ghi.');

  atomicWrite(e.abs, (bom ? '﻿' : '') + out);
  return jsonItem(kind, { ...e, data: parsed });
}

/**
 * Cập nhật một mục. `patch`: { trang_thai?, meaning_vi?, han_viet_main?, ghi_chu? } (JSON chỉ nhận trang_thai).
 * `today` dạng DD/MM/YYYY. Trả mục sau khi sửa; ném ReviewError khi sai.
 */
export function updateItem(root, kind, id, patch, today = formatDateVi()) {
  checkKind(kind);
  if (typeof id !== 'string' || id === '' || id.length > 200) throw new ReviewError('bad-input', 'id không hợp lệ.');
  if (!patch || typeof patch !== 'object') throw new ReviewError('bad-input', 'Thiếu dữ liệu cập nhật.');
  return kind in CSV_KINDS ? updateCsv(root, kind, id, patch, today) : updateJson(root, kind, id, patch, today);
}
