"use client";

import { useEffect, useState } from "react";

export type SaveState = "idle" | "saving" | "saved" | "failed";

/** "Đã lưu" chỉ là xác nhận ngắn: tự ẩn sau 2 giây, chỉ lỗi và đang lưu ở lại. */
const SAVED_VISIBLE_MS = 2000;

/** Vùng thông báo lưu: luôn có trong DOM để trình đọc màn hình đọc khi nội dung đổi. */
export function SaveStatus({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    if (state !== "saved") return;
    const reset = setTimeout(() => setExpired(false), 0);
    const hide = setTimeout(() => setExpired(true), SAVED_VISIBLE_MS);
    return () => {
      clearTimeout(reset);
      clearTimeout(hide);
    };
  }, [state]);

  return (
    <span aria-live="polite" className="inline-flex min-h-6 items-center text-sm text-ink-2">
      {state === "saving" && "Đang lưu…"}
      {state === "saved" && !expired && "Đã lưu"}
      {state === "failed" && (
        <>
          <span className="font-medium text-bad">Chưa lưu được.</span>
          <button
            type="button"
            onClick={onRetry}
            className="ml-1 inline-flex min-h-11 items-center px-2 font-bold text-ink underline underline-offset-4"
          >
            Thử lại
          </button>
        </>
      )}
    </span>
  );
}
