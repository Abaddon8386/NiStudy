"use client";

import { useSyncExternalStore } from "react";
import { dayPhase, type DayPhase } from "./day-phase";

// Kiểm lại mỗi phút (rẻ: chỉ đọc giờ); React bỏ qua nếu pha không đổi.
function subscribe(cb: () => void) {
  const id = window.setInterval(cb, 60_000);
  return () => window.clearInterval(id);
}
const snapshot = (): DayPhase => dayPhase(new Date().getHours());
// Máy chủ và lần hydrate đầu luôn là "day" để không lệch; sau mount mới lấy giờ máy.
const serverSnapshot = (): DayPhase => "day";

/** Pha trong ngày theo giờ máy người dùng; trước khi mount là "day". */
export function useDayPhase(): DayPhase {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
