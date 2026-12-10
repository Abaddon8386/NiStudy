import { displayPattern } from "./pattern-display";

export type PatternPart = { kind: "slot" | "jp" | "join"; text: string };

const LATIN = /[A-Za-zÀ-ỹ]/;
const JOIN = new Set(["＋", "+", "→"]);

/** Tách theo khoảng trắng nhưng giữ nguyên phần trong ngoặc ("N(thể ない, bỏ い)" là một cụm). */
function splitSpaces(s: string): string[] {
  const out: string[] = [];
  let cur = "";
  let depth = 0;
  for (const ch of s) {
    if (ch === "(" || ch === "（") depth++;
    if (ch === ")" || ch === "）") depth = Math.max(0, depth - 1);
    if (/\s/.test(ch) && depth === 0) {
      if (cur) out.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

/**
 * Chỉ để HIỂN THỊ sơ đồ mẫu câu: chia mẫu (đã đổi N1/N2 → A/B) thành các dòng biến thể (ngăn bởi " ／ ")
 * và các cụm: `slot` = chỗ điền (có chữ Latin: A, V, Câu 1, N(nơi)…), `jp` = phần tiếng Nhật cố định, `join` = ＋/→.
 */
export function patternRows(pattern: string): PatternPart[][] {
  return displayPattern(pattern)
    .split(/\s+／\s+/)
    .map((variant) => {
      const tokens = splitSpaces(variant.replace(/、(?=\S)/g, "、 "));
      const parts: PatternPart[] = [];
      for (const t of tokens) {
        const prev = parts[parts.length - 1];
        // "Câu 1", "Số lượng": gộp chữ số hoặc từ viết thường vào chỗ điền ngay trước.
        const open = prev ? (prev.text.match(/[[「]/g)?.length ?? 0) - (prev.text.match(/[\]」]/g)?.length ?? 0) : 0;
        if (prev && prev.kind === "slot" && (open > 0 || /^(\d+|[a-zà-ỹ]+)$/.test(t))) {
          prev.text += ` ${t}`;
          continue;
        }
        parts.push({ kind: JOIN.has(t) ? "join" : LATIN.test(t) ? "slot" : "jp", text: t });
      }
      return parts;
    })
    .filter((r) => r.length > 0);
}

/** Sơ đồ chỉ hợp với mẫu ngắn: ≤3 biến thể, mỗi dòng 2–8 cụm, có phần tiếng Nhật, không phải bảng chia thể ("Nhóm I: …"). */
export function diagramFriendly(rows: PatternPart[][]): boolean {
  return (
    rows.length > 0 &&
    rows.length <= 3 &&
    rows.every((r) => r.length >= 2 && r.length <= 8 && r.some((p) => p.kind === "jp") && r.every((p) => !p.text.includes(":")))
  );
}
