"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/ui/Button";
import { Notice } from "@/ui/Notice";
import { playClip, speak, stopSpeaking, useJapaneseVoice } from "@/lib/speech";
import { MAX_RECORD_MS, type Clip } from "@/lib/recording/recorder";
import { useRecorder } from "@/lib/recording/hooks";
import { deleteRecording, getRecording, saveRecording, type SavedRecording } from "@/lib/recording/store";

export interface RecordControlsProps {
  /** Khóa từ `recordingKey(...)`; null khi chưa biết người dùng (nút Ghi bị khóa). Nên đặt `key={recordKey}` ở nơi gọi. */
  recordKey: string | null;
  maxMs?: number;
  /** Có thì hiện nút "So sánh": đọc mẫu (TTS) rồi phát bản của người học. */
  compare?: { text: string; pitch?: number; rate?: number; voice?: SpeechSynthesisVoice | null; clipUrl?: string | null } | null;
  /** Gọi sau khi lưu bản ghi mới / xóa bản ghi. */
  onSaved?: () => void;
  onDeleted?: () => void;
  className?: string;
}

const fmt = (ms: number) => `0:${String(Math.floor(ms / 1000)).padStart(2, "0")}`;

type Playing = "none" | "mine" | "compare";

/**
 * Ghi / Dừng / Nghe lại / So sánh / Xóa cho một câu, kèm ghi chú quyền riêng tư. Dùng chung /noi và /kaiwa.
 * Xin micro chỉ khi bấm Ghi. Từ chối quyền hay không hỗ trợ thì báo rõ, phần còn lại của trang vẫn dùng được.
 */
export function RecordControls({ recordKey, maxMs = MAX_RECORD_MS, compare, onSaved, onDeleted, className }: RecordControlsProps) {
  const { status: voiceStatus, voice } = useJapaneseVoice();
  const [saved, setSaved] = useState<SavedRecording | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [playing, setPlaying] = useState<Playing>("none");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const token = useRef(0);
  const alive = useRef(true);
  const keyRef = useRef(recordKey);
  useEffect(() => {
    keyRef.current = recordKey;
  });

  const stopAll = useCallback(() => {
    token.current++;
    stopSpeaking();
    const a = audioRef.current;
    if (a) {
      a.onended = null;
      a.onerror = null;
      a.pause();
    }
    audioRef.current = null;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    if (alive.current) setPlaying("none");
  }, []);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stopAll();
    };
  }, [stopAll]);

  // Nạp bản đã lưu cho khóa này.
  useEffect(() => {
    if (!recordKey) return;
    let live = true;
    void getRecording(recordKey).then((r) => {
      if (live) setSaved(r);
    });
    return () => {
      live = false;
    };
  }, [recordKey]);

  const rec = useRecorder({
    maxMs,
    onComplete: (clip: Clip) => {
      const key = keyRef.current;
      if (!key) return;
      saveRecording(key, clip.blob, { mimeType: clip.mimeType, durationMs: clip.durationMs })
        .then(() => {
          if (!alive.current) return;
          setSaved({ blob: clip.blob, mimeType: clip.mimeType, durationMs: clip.durationMs, createdAt: Date.now() });
          setNotice(clip.auto ? `Đã tự dừng khi đủ ${Math.round(maxMs / 1000)} giây.` : null);
          onSaved?.();
        })
        .catch(() => {
          if (alive.current) setNotice("Không lưu được bản ghi trên máy này. Bạn thử ghi lại nhé.");
        });
    },
  });
  const recording = rec.state === "recording";

  /** Phát bản của người học; `onEnd` khi hết. Trả false nếu không phát được. */
  function playMine(mode: Playing, myToken: number) {
    if (!saved) return;
    const url = URL.createObjectURL(saved.blob);
    urlRef.current = url;
    const a = new Audio(url);
    audioRef.current = a;
    const end = () => {
      if (token.current !== myToken) return;
      stopAll();
    };
    a.onended = end;
    a.onerror = () => {
      end();
      if (alive.current) setNotice("Không phát lại được bản ghi này.");
    };
    setPlaying(mode);
    a.play().catch(() => {
      end();
      if (alive.current) setNotice("Không phát lại được bản ghi này.");
    });
  }

  function onListen() {
    if (playing !== "none") return stopAll();
    stopAll();
    setNotice(null);
    playMine("mine", token.current);
  }

  function onCompare() {
    if (playing !== "none") return stopAll();
    stopAll();
    setNotice(null);
    if (!compare) return;
    const my = token.current;
    setPlaying("compare");
    let ended = false;
    const onEnd = () => {
      ended = true;
      if (token.current !== my || !alive.current) return;
      const a = audioRef.current;
      if (a) return;
      playMine("compare", my);
    };
    const sampleVoice = compare.voice === undefined ? voice : compare.voice;
    if (compare.clipUrl) {
      playClip({ url: compare.clipUrl, fallback: { text: compare.text, pitch: compare.pitch, rate: compare.rate, voice: sampleVoice } }, compare.rate, onEnd);
    } else {
      speak(compare.text, sampleVoice, { pitch: compare.pitch, rate: compare.rate, onEnd });
    }
    // Không phát được mẫu (onEnd đồng bộ) thì onEnd ở trên đã chuyển sang bản của người học.
    void ended;
  }

  async function onDelete() {
    if (!recordKey) return;
    stopAll();
    try {
      await deleteRecording(recordKey);
      setSaved(null);
      setNotice(null);
      onDeleted?.();
    } catch {
      setNotice("Chưa xóa được bản ghi. Hãy thử lại.");
    }
  }

  function onRecord() {
    if (recording) return rec.stop();
    stopAll();
    setNotice(null);
    void rec.start();
  }

  const showCompare = !!compare && (voiceStatus === "ready" || !!compare.clipUrl) && !!saved;
  const busy = rec.state === "requesting";

  const recLabel = recording ? "Dừng" : busy ? "Đang xin micro…" : saved ? "Ghi lại" : "Ghi";

  return (
    <div className={`flex flex-col gap-3 ${className ?? ""}`.trim()} data-testid="record-controls">
      <div className="flex items-center gap-4">
        {/* Nút ghi tròn đỏ: chấm tròn khi chờ, ô vuông khi đang ghi (kèm vòng đập nhẹ, tắt khi reduced-motion). */}
        <button
          type="button"
          aria-label={recLabel}
          aria-pressed={recording}
          data-recording={recording ? "true" : "false"}
          disabled={!recordKey || busy || rec.state === "unsupported"}
          onClick={onRecord}
          className="press relative inline-flex size-[72px] shrink-0 items-center justify-center rounded-full border-4 border-ink bg-bad text-white disabled:cursor-default disabled:border-ring disabled:bg-hair disabled:text-ink-2"
        >
          {recording ? (
            <span aria-hidden="true" className="absolute -inset-2 rounded-full border-2 border-bad opacity-60 motion-safe:animate-pulse" />
          ) : null}
          <span aria-hidden="true" className={`block bg-current ${recording ? "size-6 rounded-md" : "size-6 rounded-full"}`} />
        </button>
        <div className="min-w-0 flex-1">
          {recording ? (
            <p className="flex items-center gap-2 text-base font-bold tabular-nums" data-testid="rec-indicator">
              <span aria-hidden="true" className="inline-block size-3 rounded-full bg-bad" />
              <span role="status">Đang ghi</span>
              <span aria-hidden="true">
                {fmt(rec.elapsedMs)} / {fmt(maxMs)}
              </span>
            </p>
          ) : (
            <p aria-hidden="true" className="text-base font-bold">
              {busy ? "Đang xin micro…" : saved ? "Ghi lại" : "Ghi âm"}
            </p>
          )}
          <p className="mt-0.5 flex items-center gap-1.5 text-[14px] leading-[1.4] text-ink-2">
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="7" width="10" height="7" rx="1.5" />
              <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
            </svg>
            Chỉ lưu trên máy này
          </p>
        </div>
      </div>

      {saved ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" disabled={recording} aria-pressed={playing === "mine"} onClick={onListen}>
            <span aria-hidden="true">{playing === "mine" ? "■" : "▶"}</span>
            {playing === "mine" ? "Dừng nghe" : "Nghe lại"}
          </Button>
          {showCompare ? (
            <Button variant="secondary" disabled={recording} aria-pressed={playing === "compare"} onClick={onCompare}>
              <span aria-hidden="true">{playing === "compare" ? "■" : "⇄"}</span>
              {playing === "compare" ? "Dừng so sánh" : "So sánh"}
            </Button>
          ) : null}
          <Button variant="ghost" disabled={recording} onClick={() => void onDelete()}>
            Xóa bản ghi
          </Button>
        </div>
      ) : null}

      {rec.error ? <Notice tone={rec.state === "error" ? "error" : "warn"}>{rec.error}</Notice> : null}
      {notice ? <Notice tone="info">{notice}</Notice> : null}
    </div>
  );
}
