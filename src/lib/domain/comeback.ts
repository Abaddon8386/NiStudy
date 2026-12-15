import type { SessionCard } from "./queue";

/** Từ ngần này thẻ ĐẾN HẠN (không tính thẻ mới) trở lên thì gợi ý ôn bớt trước (quay lại sau khi nghỉ). */
export const COMEBACK_DUE_MIN = 60;
/** Số thẻ cũ ôn trước khi người dùng chọn "ôn bớt". */
export const COMEBACK_BATCH = 30;

/** Số thẻ đến hạn trong hàng chờ (không tính thẻ mới). */
export function dueCount(cards: readonly SessionCard[]): number {
  let n = 0;
  for (const c of cards) if (!c.isNew) n++;
  return n;
}

/** Có nên hiện gợi ý "ôn 30 thẻ trước" không. */
export function shouldOfferComeback(cards: readonly SessionCard[]): boolean {
  return dueCount(cards) >= COMEBACK_DUE_MIN;
}

/**
 * Phiên "ôn bớt": chỉ COMEBACK_BATCH thẻ đến hạn đầu hàng chờ, không thẻ mới.
 * `get_today_queue` đã sắp thẻ đến hạn theo `due` tăng dần nên đầu hàng chờ là thẻ quá hạn lâu nhất.
 */
export function pickComebackBatch(cards: readonly SessionCard[], batch = COMEBACK_BATCH): SessionCard[] {
  return cards.filter((c) => !c.isNew).slice(0, batch);
}
