"use client";

import { useSyncExternalStore } from "react";
import { FEEDBACK_URL } from "@/components/legal/legal-page";

/** Tùy chọn thiết bị (không gắn userId, không xóa khi đăng xuất). */
export const BETA_NOTE_KEY = "nihongo:beta-note-hidden";

/** Ghi chú "bản thử": nội dung học còn là bản nháp. Đọc localStorage sau mount để không lệch hydrate. */
const listeners = new Set<() => void>();
let dismissed = false; // dự phòng khi localStorage lỗi: ẩn trong phiên này
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => void listeners.delete(cb);
}
function isHidden(): boolean {
  if (dismissed) return true;
  try {
    return localStorage.getItem(BETA_NOTE_KEY) === "1";
  } catch {
    return false; // không đọc được thì vẫn hiện
  }
}

export function BetaNote() {
  // Máy chủ và lần hydrate đầu: coi như ẩn (không lệch); sau mount mới đọc localStorage.
  const hidden = useSyncExternalStore(subscribe, isHidden, () => true);
  if (hidden) return null;

  const close = () => {
    dismissed = true;
    try {
      localStorage.setItem(BETA_NOTE_KEY, "1");
    } catch {
      /* không lưu được: chỉ ẩn trong phiên */
    }
    listeners.forEach((l) => l());
  };

  return (
    <aside
      aria-label="Ghi chú bản thử"
      data-testid="beta-note"
      className="flex items-start gap-3 rounded-[16px] border-2 border-ring bg-paper py-2 pr-1 pl-4 text-base"
    >
      <span className="mt-2.5 shrink-0 rounded-full bg-marker px-3 py-0.5 text-[14px] leading-[1.4] font-bold text-ink">
        Bản thử
      </span>
      <p className="min-w-0 flex-1 py-2 leading-[1.5]">
        Nghĩa tiếng Việt và bài học đang được soạn, có thể còn sai. Thấy chỗ nào sai hay khó hiểu, hãy góp ý.{" "}
        <a
          href={FEEDBACK_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="press inline-flex min-h-11 items-center gap-1 font-bold underline underline-offset-4"
        >
          Góp ý
          <span className="sr-only"> (mở tab mới)</span>
          <span aria-hidden="true">↗</span>
        </a>
      </p>
      <button
        type="button"
        onClick={close}
        aria-label="Ẩn ghi chú bản thử"
        className="press inline-flex size-11 shrink-0 items-center justify-center rounded-full text-[22px] leading-none"
      >
        <span aria-hidden="true">×</span>
      </button>
    </aside>
  );
}
