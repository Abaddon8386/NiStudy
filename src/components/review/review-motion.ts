import type { FsrsRating } from "@/lib/domain/fsrs";
import type { SessionResult } from "@/lib/domain/session";

export type FlyDirection = "left" | "down" | "right" | "up";

/** Hướng thẻ vừa chấm bay đi: Quên sang trái, Khó nhớ xuống, Nhớ sang phải, Dễ lên trên. */
export function flyDirection(rating: FsrsRating): FlyDirection {
  return rating === 1 ? "left" : rating === 2 ? "down" : rating === 3 ? "right" : "up";
}

/** Số lượt nhớ (Nhớ hoặc Dễ) liên tiếp tính từ lượt cuối của phiên. */
export function trailingStreak(results: readonly SessionResult[]): number {
  let n = 0;
  for (let i = results.length - 1; i >= 0 && results[i].rating >= 3; i--) n++;
  return n;
}

/** Mốc "連続" vừa đạt ở lượt cuối (5, 10, 15…); không có mốc thì null. */
export function streakMilestone(results: readonly SessionResult[], every = 5): number | null {
  const n = trailingStreak(results);
  return n > 0 && n % every === 0 ? n : null;
}

/**
 * Vị trí các chấm trạm trên thanh tiến độ "con đường" (phần trăm, không gồm 0 và 100).
 * Nhiều thẻ quá thì chỉ chấm theo bước để thanh không thành vệt dày (tối đa `max` chấm).
 */
export function roadStops(total: number, max = 12): number[] {
  if (total <= 1) return [];
  const step = Math.max(1, Math.ceil(total / max));
  const out: number[] = [];
  for (let i = step; i < total; i += step) out.push((i / total) * 100);
  return out;
}
