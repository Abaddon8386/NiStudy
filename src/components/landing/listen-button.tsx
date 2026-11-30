"use client";

import { useEffect, useRef, useState } from "react";
import { speak, useJapaneseVoice } from "@/lib/speech";

/**
 * Nút loa lớn của mỗi cảnh: bấm là nghe câu tiếng Nhật bằng giọng của thiết bị (ja-JP, đọc theo kana).
 * Không có giọng (hoặc trình duyệt không hỗ trợ): không hiện gì. Vùng bấm 72px.
 */
export function ListenButton({ text, label }: { text: string; label: string }) {
  const { status, voice } = useJapaneseVoice();
  const [playing, setPlaying] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  if (status !== "ready") return null;
  return (
    <button
      type="button"
      className="sc-listen press"
      aria-label={`Phát âm: ${label}`}
      data-playing={playing ? "" : undefined}
      onClick={() => {
        let ended = false;
        speak(text, voice, {
          onEnd: () => {
            ended = true;
            if (alive.current) setPlaying(false);
          },
        });
        if (!ended && alive.current) setPlaying(true);
      }}
    >
      <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" fill="currentColor" />
        <path className="sc-wave" d="M15.5 9a4 4 0 0 1 0 6" />
        <path className="sc-wave" d="M18 6.5a7.5 7.5 0 0 1 0 11" />
      </svg>
    </button>
  );
}
