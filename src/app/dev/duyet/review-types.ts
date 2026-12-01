import type { ReviewItem, ReviewKind } from "../../../../scripts/data/lib/review.mjs";

export type { ReviewItem, ReviewKind };

/** Chuỗi chữ thường để lọc theo ô tìm (id, chữ Nhật, nghĩa, tiêu đề). */
export function searchText(it: ReviewItem): string {
  const parts: unknown[] = [it.id];
  if (it.fields) parts.push(it.fields.word, it.fields.reading, it.fields.meaning_vi, it.fields.han_viet_main);
  if (it.data) parts.push(it.data.title, it.data.title_ja, it.data.pattern, it.data.meaning_vi, it.data.topic);
  return parts
    .filter((p): p is string => typeof p === "string")
    .join(" ")
    .normalize("NFC")
    .toLowerCase();
}
