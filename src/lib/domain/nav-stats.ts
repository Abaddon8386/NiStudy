/** Số hiển thị trên thanh điều hướng (huy hiệu Ôn tập, vòng tiến độ Hôm nay, chuỗi ngày/XP). Hàm thuần. */
import type { DashboardData } from "./dashboard-view";

export interface NavStats {
  /** Thẻ đến hạn sẽ ôn hôm nay (đã chặn theo giới hạn ôn mỗi ngày, cùng cách tính với trang chính). */
  due: number;
  newDone: number;
  newGoal: number;
  streak: number;
  xpToday: number;
}

export function navStatsFrom(d: DashboardData): NavStats {
  return {
    due: Math.max(0, Math.min(d.dueCount, d.reviewLimit)),
    newDone: Math.max(0, d.newDoneToday),
    newGoal: Math.max(0, d.newPerDay),
    streak: Math.max(0, d.streak),
    xpToday: Math.max(0, d.xpToday),
  };
}

/** Chữ trên huy hiệu số thẻ đến hạn; null khi 0 (ẩn huy hiệu). */
export function dueBadgeText(due: number): string | null {
  if (!(due > 0)) return null;
  return due > 99 ? "99+" : String(Math.floor(due));
}

/** Tỉ lệ 0..1 của vòng tiến độ thẻ mới; null khi chưa có mục tiêu (ẩn vòng). */
export function newRingFraction(done: number, goal: number): number | null {
  if (!(goal > 0)) return null;
  return Math.min(1, Math.max(0, done / goal));
}
