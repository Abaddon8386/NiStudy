// Nghe hội thoại: data/vi/listening/<level>/<NN>-<slug>.json, dùng lại hạ tầng đọc hiểu (reading.mjs).
// Đặc tả: listening-spec mục 1 và 3. Bài nghe là dòng reading_passages với kind='listening'.
import { nfcDeep } from './grammar.mjs';
import { loadReadingFiles, validateReadingPassage, validateReadingSet } from './reading.mjs';

const HAN = /[\p{Script=Han}々]/u;
const SENTENCES = { N5: [6, 14], N4: [8, 18] };
const str = (v) => typeof v === 'string' && v.trim() !== '';

/** Luật riêng của bài nghe, chạy sau các luật chung của bài đọc. */
function listeningExtra(e, p) {
  if (!str(p.scene_vi)) e.push('scene_vi rỗng');
  const ids = new Set();
  if (!Array.isArray(p.speakers) || p.speakers.length < 2 || p.speakers.length > 3) e.push('speakers phải có 2–3 người');
  else
    p.speakers.forEach((s, i) => {
      const w = `speakers[${i}]`;
      if (!s || typeof s !== 'object') return e.push(`${w} không phải đối tượng`);
      if (!(typeof s.id === 'string' && /^[a-z]$/.test(s.id))) e.push(`${w}.id phải là một chữ thường`);
      else if (ids.has(s.id)) e.push(`${w}.id "${s.id}" trùng`);
      else ids.add(s.id);
      if (!str(s.name)) e.push(`${w}.name rỗng`);
      else if (HAN.test(s.name)) e.push(`${w}.name không được chứa kanji (viết kana/katakana)`);
      if (!str(s.name_vi)) e.push(`${w}.name_vi rỗng`);
    });
  if (Array.isArray(p.paragraphs) && ids.size > 0) {
    const used = new Set();
    p.paragraphs.forEach((para, i) => {
      if (!Array.isArray(para)) return;
      para.forEach((s, j) => {
        if (!s || typeof s !== 'object') return;
        if (!str(s.speaker) || !ids.has(s.speaker)) e.push(`paragraphs[${i}][${j}].speaker "${s.speaker}" không thuộc speakers`);
        else used.add(s.speaker);
      });
    });
    for (const id of ids) if (!used.has(id)) e.push(`người nói "${id}" không có câu nào`);
  }
}

export const LISTENING_MODE = { idPrefix: 'nghe-', keys: ['scene_vi', 'speakers'], sentences: SENTENCES, extra: listeningExtra };

/** Đọc `<dir>/<level>/*.json` (cùng định dạng thư mục với bài đọc). */
export const loadListeningFiles = loadReadingFiles;

export function validateListeningPassage(p, dirLevel, file, kanjiLevels) {
  return validateReadingPassage(p, dirLevel, file, kanjiLevels, LISTENING_MODE);
}

/** Lỗi cả bộ nghe + id không trùng bài đọc (readingIds: Set hoặc mảng id). */
export function validateListeningSet(files, kanjiLevels, readingIds = []) {
  const errs = validateReadingSet(files, kanjiLevels, LISTENING_MODE);
  const taken = new Set(readingIds);
  for (const f of files) {
    const id = f.data?.id;
    if (typeof id === 'string' && taken.has(id)) errs.push(`${f.file}: id "${id}" trùng với bài đọc`);
  }
  return errs;
}

/** Dòng reading_passages kind='listening' (cùng thứ tự khóa với buildReading), sắp theo id. */
export function buildListening(files, includeDrafts) {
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
      kind: 'listening',
      scene_vi: p.scene_vi,
      speakers: p.speakers,
      paragraphs: p.paragraphs,
      glossary: p.glossary,
      questions: p.questions,
      published: p.trang_thai === 'duyet' || (includeDrafts && p.trang_thai === 'nhap'),
    };
  });
  return rows.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
