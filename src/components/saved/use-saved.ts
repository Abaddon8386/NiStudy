"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { browserStorage } from "@/lib/mock-test/storage";
import { loadSaved, removeSaved, savedKey, toggleSaved, type SavedInput, type SavedItem } from "@/lib/saved";

const CHANGE = "nihongo:saved-change";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(CHANGE, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(CHANGE, cb);
  };
}

/** Danh sách từ đã lưu của người dùng (mới nhất trước) và thao tác lưu/bỏ lưu. Chỉ localStorage; rỗng khi chưa biết người dùng. */
export function useSaved(userId: string | null) {
  // Snapshot là chuỗi thô nên ổn định giữa các lần render; chỉ phân tích khi chuỗi đổi.
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return userId ? (browserStorage()?.getItem(savedKey(userId)) ?? "") : "";
      } catch {
        return "";
      }
    },
    () => "",
  );
  const items: SavedItem[] = useMemo(
    () => (userId ? loadSaved({ getItem: () => raw || null, setItem() {}, removeItem() {} }, userId) : []),
    [raw, userId],
  );
  const toggle = useCallback(
    (input: SavedInput) => {
      toggleSaved(browserStorage(), userId, input);
      window.dispatchEvent(new Event(CHANGE));
    },
    [userId],
  );
  const remove = useCallback(
    (id: string) => {
      removeSaved(browserStorage(), userId, id);
      window.dispatchEvent(new Event(CHANGE));
    },
    [userId],
  );
  return { items, toggle, remove };
}
