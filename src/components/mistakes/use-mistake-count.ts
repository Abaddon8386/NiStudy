"use client";

import { useSyncExternalStore } from "react";
import { browserStorage } from "@/lib/mock-test/storage";
import { loadMistakes } from "@/lib/mistakes";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
}

/** Số câu sai đang chờ ôn lại của người dùng (0 khi chưa biết người dùng, trên máy chủ hoặc không đọc được localStorage). */
export function useMistakeCount(userId: string | null): number {
  return useSyncExternalStore(
    subscribe,
    () => (userId ? loadMistakes(browserStorage(), userId).length : 0),
    () => 0,
  );
}
