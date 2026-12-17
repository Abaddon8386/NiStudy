"use client";

import { useCurrentUserId } from "@/components/auth/current-user";
import { savedFromCard } from "@/lib/saved";
import type { SessionCard } from "@/lib/domain/queue";
import { useSaved } from "./use-saved";

/**
 * Nút ★ "Lưu từ" ở mặt sau thẻ ôn (chỉ vocab và kanji). Lưu cục bộ theo tài khoản, không ghi máy chủ.
 * Chiều rộng cố định cho hai nhãn để bấm không làm lệch bố cục; dưới 640px chỉ hiện biểu tượng (tên truy cập giữ nguyên).
 */
export function SaveCardButton({ card }: { card: SessionCard }) {
  const userId = useCurrentUserId();
  const { items, toggle } = useSaved(userId);
  const input = savedFromCard(card);
  if (!input || !userId) return null;
  const saved = items.some((s) => s.id === input.id);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? "Đã lưu" : "Lưu từ"}
      data-testid="save-card"
      onClick={() => toggle(input)}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 self-end rounded-full border-2 border-ink px-3 text-base font-bold transition-colors duration-100 data-[saved=true]:bg-marker sm:min-w-[116px]"
      data-saved={saved}
    >
      <span aria-hidden="true" className="text-[20px] leading-none">
        {saved ? "★" : "☆"}
      </span>
      <span aria-hidden="true" className="max-sm:hidden">
        {saved ? "Đã lưu" : "Lưu từ"}
      </span>
    </button>
  );
}
