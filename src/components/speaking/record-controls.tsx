"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/ui/Button";
import { Notice } from "@/ui/Notice";
import { speak, stopSpeaking, useJapaneseVoice } from "@/lib/speech";
import { MAX_RECORD_MS, type Clip } from "@/lib/recording/recorder";
import { useRecorder } from "@/lib/recording/hooks";
import { deleteRecording, getRecording, saveRecording, type SavedRecording } from "@/lib/recording/store";

export interface RecordControlsProps {
  /** Khóa từ `recordingKey(...)`; null khi chưa biết người dùng (nút Ghi bị khóa). Nên đặt `key={recordKey}` ở nơi gọi. */
  recordKey: string | null;
  maxMs?: number;
  /** Có thì hiện nút "So sánh": đọc mẫu (TTS) rồi phát bản của người học. */
  compare?: { text: string; pitch?: number; rate?: number } | null;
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
    speak(compare.text, voice, {
      pitch: compare.pitch,
      rate: compare.rate,
      onEnd: () => {
        ended = true;
        if (token.current !== my || !alive.current) return;
        const a = audioRef.current;
        if (a) return;
        playMine("compare", my);
      },
    });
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

  const showCompare = !!compare && voiceStatus === "ready" && !!saved;
  const busy = rec.state === "requesting";

  return (
    <div className={`flex flex-col gap-3 ${className ?? ""}`.trim()} data-testid="record-controls">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant={recording ? "danger" : "primary"}
          aria-pressed={recording}
          disabled={!recordKey || busy || rec.state === "unsupported"}
          onClick={onRecord}
        >
          <span aria-hidden="true">{recording ? "■" : "●"}</span>
          {recording ? "Dừng" : busy ? "Đang xin micro…" : saved ? "Ghi lại" : "Ghi"}
        </Button>
        {saved ? (
          <>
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
          </>
        ) : null}
      </div>

      {recording ? (
        <p className="flex items-center gap-2 text-base font-bold tabular-nums" data-testid="rec-indicator">
          <span aria-hidden="true" className="inline-block size-3 rounded-full bg-bad" />
          <span role="status">Đang ghi</span>
          <span aria-hidden="true">
            {fmt(rec.elapsedMs)} / {fmt(maxMs)}
          </span>
        </p>
      ) : null}

      {rec.error ? <Notice tone={rec.state === "error" ? "error" : "warn"}>{rec.error}</Notice> : null}
      {notice ? <Notice tone="info">{notice}</Notice> : null}

      <p className="text-[14px] leading-[1.5] text-ink-2">Bản ghi chỉ lưu trên máy này, không tải lên.</p>
    </div>
  );
}
