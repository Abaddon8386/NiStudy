"use client";

import Link from "next/link";
import { useJapaneseVoice } from "@/lib/speech";

/**
 * Một dòng báo vì sao không thấy nút loa: thiết bị chưa có giọng tiếng Nhật (FR-C2).
 * Chỉ hiện khi đã biết là không có giọng; đang kiểm tra hoặc đã có giọng thì không render gì.
 * Đặt đúng một lần mỗi màn.
 */
export function NoVoiceHint({ className, variant = "line" }: { className?: string; variant?: "line" | "compact" }) {
  const { status } = useJapaneseVoice();
  if (status !== "no-voice" && status !== "unsupported") return null;
  const icon = (cls: string) => (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" className={cls} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" fill="currentColor" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </svg>
  );
  if (variant === "compact") {
    // Cao đúng 44px như hàng header nên xuất hiện muộn cũng không đẩy nội dung bên dưới.
    return (
      <Link
        href="/cai-dat#am-thanh"
        data-testid="no-voice-hint"
        aria-label="Thiết bị chưa có giọng tiếng Nhật nên chưa phát âm được. Cách cài giọng"
        className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 text-[14px] text-ink-2 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${className ?? ""}`.trim()}
      >
        {icon("shrink-0")}
        <span className="hidden sm:inline">Chưa có giọng</span>
      </Link>
    );
  }
  return (
    <p data-testid="no-voice-hint" className={`flex items-start gap-2 text-[14px] leading-[1.5] text-ink-2 ${className ?? ""}`.trim()}>
      {icon("mt-0.5 shrink-0")}
      <span className="min-w-0">
        Thiết bị chưa có giọng tiếng Nhật nên chưa phát âm được.
        <Link
          href="/cai-dat#am-thanh"
          className="flex min-h-11 w-fit items-center font-medium text-ink underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          Cách cài giọng
        </Link>
      </span>
    </p>
  );
}
