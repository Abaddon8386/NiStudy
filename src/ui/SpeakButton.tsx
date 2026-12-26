"use client";

import { useEffect, useId, useRef, useState } from "react";
import { playClip, speak, stopSpeaking, useJapaneseVoice } from "@/lib/speech";

const JA_RE = /[\u3040-\u30ff\u3400-\u9fff]/;

/**
 * Nút tròn biểu tượng loa phát `text` bằng giọng tiếng Nhật của thiết bị (FR-C1).
 * Không có giọng (hoặc trình duyệt không hỗ trợ) thì không hiện gì (FR-C2). Vùng bấm 44px.
 * `label` là chữ hiển thị cho tên nút, mặc định lấy `text`.
 */
export function SpeakButton({
  text,
  label,
  className,
  pitch,
  rate,
  voice: voiceOverride,
  clipUrl,
}: {
  text: string;
  label?: string;
  className?: string;
  /** Cao độ riêng (bài nghe: theo người nói). */
  pitch?: number;
  rate?: number;
  /** Giọng riêng (bài nghe/kaiwa: theo nhân vật); bỏ trống thì dùng giọng đã chọn ở Cài đặt. */
  voice?: SpeechSynthesisVoice | null;
  /** File âm thanh dựng sẵn (giọng nhân vật); có thì phát file, lỗi thì rơi về giọng máy. Nút hiện cả khi máy không có giọng. */
  clipUrl?: string | null;
}) {
  const { status, voice: chosen } = useJapaneseVoice();
  const voice = voiceOverride === undefined ? chosen : voiceOverride;
  const [playing, setPlaying] = useState(false);
  const alive = useRef(true);
  const uid = useId();
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  if (status !== "ready" && !clipUrl) return null;
  const shown = label ?? text;

  return (
    <button
      type="button"
      aria-labelledby={`${uid}-p ${uid}-t`}
      aria-pressed={playing}
      data-playing={playing ? "true" : "false"}
      onClick={() => {
        // Bấm lại khi đang phát: dừng (stopSpeaking kết thúc cả lượt giọng máy lẫn file), không phát lại.
        if (playing) {
          stopSpeaking();
          if (alive.current) setPlaying(false);
          return;
        }
        // speak() báo kết thúc lượt trước (có thể là chính nút này) ngay trong lời gọi, nên bật sau cùng,
        // và chỉ khi lượt mới chưa kết thúc đồng bộ (không có giọng/lỗi).
        let ended = false;
        const onEnd = () => {
          ended = true;
          if (alive.current) setPlaying(false);
        };
        if (clipUrl) playClip({ url: clipUrl, fallback: { text, pitch, rate, voice } }, rate, onEnd);
        else speak(text, voice, { pitch, rate, onEnd });
        if (!ended && alive.current) setPlaying(true);
      }}
      className={`ui-speak press inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-ink text-ink ${
        playing ? "bg-marker" : "bg-paper hover:bg-sand"
      } ${className ?? ""}`.trim()}
    >
      <span hidden id={`${uid}-p`}>
        Phát âm:
      </span>
      <span hidden id={`${uid}-t`} lang={JA_RE.test(shown) ? "ja" : undefined}>
        {shown}
      </span>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" fill="currentColor" />
        <path className="ui-speak-wave" d="M15.5 9a4 4 0 0 1 0 6" />
        <path className="ui-speak-wave" d="M18 6.5a7.5 7.5 0 0 1 0 11" />
      </svg>
    </button>
  );
}
