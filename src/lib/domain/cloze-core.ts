/**
 * Lõi dạng điền từ vào câu: tìm chỗ trống trong câu ví dụ và quy tắc chọn từ nhiễu.
 * Hàm thuần, không phụ thuộc React/Next; script dữ liệu (scripts/data) cũng nạp trực tiếp file này
 * nên chỉ dùng import tương đối có đuôi `.ts` và cú pháp TypeScript xóa kiểu được.
 */

import { parseRuby, rubyToBase } from "../../ui/ruby-parse.ts";

export const CLOZE_BLANK = "＿＿";
/** Số lựa chọn của một câu và số từ nhiễu soạn sẵn cho mỗi câu. */
export const CLOZE_OPTION_COUNT = 4;

const clean = (s: string | null | undefined) => (s ?? "").normalize("NFC").trim();

/** Trợ từ/đuôi thường đứng sát sau từ kana (kiểm ranh giới cụm). */
const CLOZE_PARTICLES = ["から", "まで", "でした", "です", "ました", "ます", "じゃ", "は", "が", "を", "に", "で", "と", "も", "の", "へ", "や", "か", "よ", "ね", "だ"];

/**
 * Tìm `word` trong câu ví dụ để thay bằng chỗ trống. Chỉ khớp khi chữ xuất hiện đúng một lần
 * (bỏ khoảng trắng, bỏ phần `[...]`) và đầu/cuối khớp trọn ranh giới cụm furigana.
 * Trả `before`/`after` là phần markup trước/sau, `slot` là markup gốc của chính từ đích (giữ furigana); null nếu không dùng được.
 */
export function findClozeSlot(exampleJa: string, word: string): { before: string; after: string; slot: string } | null {
  const w = clean(word).replace(/\s+/gu, "");
  if (w === "") return null;
  const segs = parseRuby(clean(exampleJa));
  // Mỗi ký tự không phải khoảng trắng: thuộc đoạn nào, vị trí trong đoạn, có phải chữ gốc của ruby không.
  const chars: { ch: string; seg: number; pos: number }[] = [];
  segs.forEach((seg, si) => {
    if ("base" in seg) [...seg.base].forEach((ch, pos) => chars.push({ ch, seg: si, pos }));
    else [...seg.text].forEach((ch, pos) => (/\s/u.test(ch) ? null : chars.push({ ch, seg: si, pos })));
  });
  const plain = chars.map((c) => c.ch).join("");
  const at = plain.indexOf(w);
  if (at < 0 || plain.indexOf(w, at + 1) >= 0) return null;
  const wLen = [...w].length;
  const head = chars[[...plain.slice(0, at)].length];
  const tail = chars[[...plain.slice(0, at)].length + wLen - 1];
  if (!head || !tail) return null;
  const hs = segs[head.seg];
  const ts = segs[tail.seg];
  if ("base" in hs && head.pos !== 0) return null;
  if ("base" in ts && tail.pos !== [...ts.base].length - 1) return null;
  const render = (seg: (typeof segs)[number]) => ("base" in seg ? `${seg.base}[${seg.rt}]` : seg.text);
  let before = segs.slice(0, head.seg).map(render).join("");
  let after = segs.slice(tail.seg + 1).map(render).join("");
  if ("text" in hs) before += [...hs.text].slice(0, head.pos).join("");
  if ("text" in ts) after = [...ts.text].slice(tail.pos + 1).join("") + after;
  // Từ toàn kana có thể nằm giữa từ khác (いる trong はいる): phải đứng đầu cụm và cuối cụm.
  if (!/[㐀-䶿一-鿿豈-﫿々〆ヶ]/u.test(w)) {
    if (before !== "" && !/[\s、「（(]$/u.test(before)) return null;
    const rest = /^\S*/u.exec(after)?.[0] ?? "";
    if (rest !== "" && !/^[。？！、」）)]/u.test(rest) && !CLOZE_PARTICLES.some((p) => rest.startsWith(p))) return null;
  }
  let slot: string;
  if (head.seg === tail.seg) {
    slot = "text" in hs ? [...hs.text].slice(head.pos, tail.pos + 1).join("") : render(hs);
  } else {
    const first = "text" in hs ? [...hs.text].slice(head.pos).join("") : render(hs);
    const last = "text" in ts ? [...ts.text].slice(0, tail.pos + 1).join("") : render(ts);
    slot = first + segs.slice(head.seg + 1, tail.seg).map(render).join("") + last;
  }
  return { before, after, slot };
}

/** Dạng đuôi của từ để chọn đáp án nhiễu cùng dạng ngữ pháp: い / đuôi hàng u / khác. */
export function endingClass(word: string): "i" | "u" | "other" {
  const last = [...clean(word)].pop() ?? "";
  if (last === "い") return "i";
  return "うくぐすつぬぶむる".includes(last) ? "u" : "other";
}

/** Câu có chỗ trống (còn furigana) và dạng thuần chữ gốc của nó. */
export function clozeSentence(slot: { before: string; after: string }) {
  const sentence = `${slot.before}${CLOZE_BLANK}${slot.after}`;
  return { sentence, plain: rubyToBase(sentence) };
}

/**
 * Từ `p` có thể là ứng viên nhiễu cho thẻ `card` không (chưa xét dạng đuôi, chưa xét việc nằm trong câu):
 * thẻ khác, cùng cấp, không đồng âm với từ đích. Giữ đúng thứ tự lọc cũ để đề thi thử theo seed không đổi.
 */
export function isClozeCandidate(
  card: { id: string; level: string | null; reading: string | null },
  p: { id: string; level: string | null; reading: string | null },
): boolean {
  return p.id !== card.id && p.level === card.level && !(clean(p.reading) !== "" && clean(p.reading) === clean(card.reading));
}

/** Từ `v` có dùng làm nhiễu được không: có chữ và chưa nằm sẵn trong câu (`sentencePlain` đã bỏ furigana). */
export function fitsClozeSentence(v: string, sentencePlain: string): boolean {
  const t = clean(v);
  return t !== "" && !sentencePlain.includes(t);
}
