"use client";

import Link from "next/link";
import { useJapaneseVoice } from "@/lib/speech";

/**
 * Một dòng báo vì sao không thấy nút loa: thiết bị chưa có giọng tiếng Nhật (FR-C2).
 * Chỉ hiện khi đã biết là không có giọng; đang kiểm tra hoặc đã có giọng thì không render gì.
 * Đặt đúng một lần mỗi màn.
 */
export function NoVoiceHint({ className }: { className?: string }) {
  const { status } = useJapaneseVoice();
  if (status !== "no-voice" && status !== "unsupported") return null;
  return (
    <p data-testid="no-voice-hint" className={`flex items-start gap-2 text-[14px] leading-[1.5] text-ink-2 ${className ?? ""}`.trim()}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" className="mt-0.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" fill="currentColor" />
        <path d="M16 9.5l5 5M21 9.5l-5 5" />
      </svg>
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
