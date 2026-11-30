"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { MAX_RECORD_MS, RecordError, canRecord, recordErrorMessage, startRecording, type ActiveRecording, type Clip } from "./recorder";

export type RecorderState = "idle" | "requesting" | "recording" | "unsupported" | "denied" | "error";

export interface UseRecorderOptions {
  /** Giới hạn thời lượng; mặc định 20 giây. */
  maxMs?: number;
  /** Gọi khi có bản ghi hoàn chỉnh (kể cả tự dừng). */
  onComplete?: (clip: Clip) => void;
}

export interface UseRecorder {
  state: RecorderState;
  /** Thông báo tiếng Việt cho state unsupported/denied/error; null nếu không lỗi. */
  error: string | null;
  elapsedMs: number;
  /** Xin micro (chỉ khi gọi) rồi ghi. Gọi lúc đang ghi/đang xin thì bỏ qua. */
  start: () => Promise<void>;
  /** Dừng; bản ghi trả qua `onComplete`. */
  stop: () => void;
}

const noop = () => () => {};

/** Hook ghi âm (đặc tả G mục 3). Rời trang/unmount thì bỏ bản ghi đang dở và nhả micro. */
export function useRecorder({ maxMs = MAX_RECORD_MS, onComplete }: UseRecorderOptions = {}): UseRecorder {
  const supported = useSyncExternalStore(noop, canRecord, () => true);
  const [state, setState] = useState<RecorderState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [elapsedMs, setElapsed] = useState(0);
  const active = useRef<ActiveRecording | null>(null);
  const busy = useRef(false);
  const alive = useRef(true);
  const tick = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const cb = useRef(onComplete);
  useEffect(() => {
    cb.current = onComplete;
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearInterval(tick.current);
      active.current?.cancel();
      active.current = null;
    };
  }, []);

  const start = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    setState("requesting");
    let rec: ActiveRecording;
    try {
      rec = await startRecording(maxMs);
    } catch (e) {
      busy.current = false;
      const kind = e instanceof RecordError ? e.kind : "failed";
      if (alive.current) {
        setError(recordErrorMessage(kind));
        setState(kind === "unsupported" ? "unsupported" : kind === "denied" ? "denied" : "error");
      }
      return;
    }
    if (!alive.current) {
      rec.cancel();
      busy.current = false;
      return;
    }
    active.current = rec;
    const t0 = Date.now();
    setElapsed(0);
    setState("recording");
    tick.current = setInterval(() => setElapsed(Math.min(Date.now() - t0, maxMs)), 100);
    try {
      const clip = await rec.done;
      clearInterval(tick.current);
      active.current = null;
      busy.current = false;
      if (!alive.current) return;
      setElapsed(clip.durationMs);
      setState("idle");
      cb.current?.(clip);
    } catch (e) {
      clearInterval(tick.current);
      active.current = null;
      busy.current = false;
      if (!alive.current) return;
      const kind = e instanceof RecordError ? e.kind : "failed";
      setError(recordErrorMessage(kind));
      setState("error");
    }
  }, [maxMs]);

  const stop = useCallback(() => {
    void active.current?.stop().catch(() => {});
  }, []);

  return {
    state: supported ? state : "unsupported",
    error: supported ? error : recordErrorMessage("unsupported"),
    elapsedMs,
    start,
    stop,
  };
}

/** userId đang đăng nhập (đọc phiên cục bộ, không gọi mạng); null khi chưa biết. */
export function useRecordingUserId(): string | null {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    createClient()
      .auth.getSession()
      .then((r) => {
        if (alive) setId(r.data.session?.user.id ?? null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return id;
}
