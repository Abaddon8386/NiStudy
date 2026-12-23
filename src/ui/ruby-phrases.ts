/**
 * Tách câu tiếng Nhật thành "cụm" để hiển thị không gãy dòng giữa từ (hàm thuần, không đụng dữ liệu).
 * Dữ liệu viết cách khoảng trắng giữa các cụm (kiểu sách N5); đoạn nằm giữa hai khoảng trắng là một cụm.
 * Dấu câu đóng đứng ngay sau chữ có furigana được gắn vào ruby đó (không bao giờ đứng một mình đầu dòng).
 */
import { parseRuby } from "./ruby-parse";

/** Dấu câu không được đứng đầu dòng. */
const TRAIL_PUNCT = /^[、。，．,.！？!?）」』】〉》〕…・ー]+/u;

export type Piece =
  | { kind: "text"; text: string }
  | { kind: "ruby"; base: string; rt: string; trail: string }
  | { kind: "slot" };

export type PhraseItem = { kind: "space"; text: string } | { kind: "phrase"; pieces: Piece[] };

export function splitPhrases(input: string): PhraseItem[] {
  const items: PhraseItem[] = [];
  let cur: Piece[] = [];
  const flush = () => {
    if (cur.length) items.push({ kind: "phrase", pieces: cur });
    cur = [];
  };
  for (const seg of parseRuby(input)) {
    if ("base" in seg) {
      cur.push({ kind: "ruby", base: seg.base, rt: seg.rt, trail: "" });
      continue;
    }
    // Chữ thường: dấu câu đứng đầu đoạn dính vào ruby liền trước (nếu có).
    let text = seg.text;
    const last = cur[cur.length - 1];
    if (last && last.kind === "ruby") {
      const m = TRAIL_PUNCT.exec(text);
      if (m) {
        last.trail = m[0];
        text = text.slice(m[0].length);
      }
    }
    for (const part of text.split(/(\s+)/u)) {
      if (!part) continue;
      if (/^\s+$/u.test(part)) {
        flush();
        items.push({ kind: "space", text: part });
      } else {
        cur.push({ kind: "text", text: part });
      }
    }
  }
  flush();
  return items;
}

/**
 * Câu có chỗ trống: nối `before` + ô trống + `after`; cụm cuối của `before` và cụm đầu của `after`
 * (nếu không cách khoảng trắng) hợp thành một cụm cùng ô trống.
 */
export function joinWithSlot(before: PhraseItem[], after: PhraseItem[]): PhraseItem[] {
  const b = [...before];
  const a = [...after];
  const tail = b[b.length - 1];
  const head = a[0];
  const pieces: Piece[] = [];
  if (tail && tail.kind === "phrase") {
    pieces.push(...tail.pieces);
    b.pop();
  }
  pieces.push({ kind: "slot" });
  if (head && head.kind === "phrase") {
    pieces.push(...head.pieces);
    a.shift();
  }
  return [...b, { kind: "phrase", pieces }, ...a];
}

/** Chữ thuần đứng trước piece `j` trong cụm (base của ruby + trail + text, không lấy cách đọc), tối đa 8 ký tự cuối. */
export function leadBefore(pieces: readonly Piece[], j: number): string {
  let s = "";
  for (let i = 0; i < j; i++) {
    const p = pieces[i];
    if (p.kind === "text") s += p.text;
    else if (p.kind === "ruby") s += p.base + p.trail;
    else s = "";
  }
  return [...s].slice(-8).join("");
}
