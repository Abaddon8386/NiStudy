"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { recordReflex } from "@/lib/games/records";
import { createReflexDeck, REFLEX_SECONDS, type GameSource, type ReflexQuestion } from "@/lib/games/words";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Ruby } from "@/ui/Ruby";
import "@/ui/q-opt.css";
import "./games.css";

const RIGHT_MS = 160;
const WRONG_MS = 600;

interface Result {
  score: number;
  wrong: number;
  isBest: boolean;
  previous: number | null;
}

/** Phản xạ: 60 giây, mỗi lượt một từ và 4 nghĩa. Đúng +1, sai hiện đáp án đúng 600ms. Phím 1–4. */
export function ReflexGame({
  source,
  recordId,
  userId,
  onAgain,
  onExit,
}: {
  source: Pick<GameSource, "cards" | "pool">;
  recordId: string;
  userId: string | null;
  onAgain: () => void;
  onExit: () => void;
}) {
  const [next] = useState(() => createReflexDeck(source, Math.random));
  const [q, setQ] = useState<ReflexQuestion>(() => next());
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(REFLEX_SECONDS * 1000);
  const [said, setSaid] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const remaining = useRef(REFLEX_SECONDS * 1000);
  const waiting = useRef(false);
  const focusPause = useRef(false);
  const endAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const counts = useRef({ score: 0, wrong: 0 });
  const done = useRef(false);
  const warned = useRef(false);
  const ids = useRef({ userId, recordId });
  useEffect(() => {
    ids.current = { userId, recordId };
  }, [userId, recordId]);
  const resultRef = useRef<HTMLHeadingElement>(null);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    clearTimeout(timer.current);
    const { score: s, wrong: w } = counts.current;
    setResult({ score: s, wrong: w, ...recordReflex(ids.current.userId, ids.current.recordId, s) });
    setSaid(`Hết giờ. Bạn được ${s} điểm.`);
  }, []);

  useEffect(() => {
    endAt.current = performance.now() + REFLEX_SECONDS * 1000;
    const id = setInterval(() => {
      if (pausedRef.current) return;
      const l = endAt.current - performance.now();
      setLeft(Math.max(0, l));
      if (l <= 10_000 && l > 0 && !warned.current) {
        warned.current = true;
        setSaid("Còn 10 giây.");
      }
      if (l <= 0) finish();
    }, 200);
    return () => {
      clearInterval(id);
      clearTimeout(timer.current);
    };
  }, [finish]);

  const pause = useCallback(() => {
    if (done.current || pausedRef.current) return;
    pausedRef.current = true;
    remaining.current = Math.max(0, endAt.current - performance.now());
    clearTimeout(timer.current);
    if (waiting.current) {
      waiting.current = false;
      setQ(next());
    }
    setPicked(null);
    setLeft(remaining.current);
    setPaused(true);
    setSaid("Đã tạm dừng.");
  }, [next]);

  const resume = useCallback(() => {
    if (done.current || !pausedRef.current) return;
    endAt.current = performance.now() + remaining.current;
    pausedRef.current = false;
    focusPause.current = true;
    setPaused(false);
    setSaid("Chơi tiếp.");
  }, []);

  useEffect(() => {
    if (paused) document.getElementById("reflex-resume")?.focus();
    else if (focusPause.current) {
      focusPause.current = false;
      document.getElementById("reflex-pause")?.focus();
    }
  }, [paused]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "hidden") pause();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [pause]);

  const choose = useCallback(
    (i: number) => {
      if (done.current || pausedRef.current || picked !== null || i < 0 || i >= q.options.length) return;
      const ok = i === q.correctIndex;
      setPicked(i);
      if (ok) {
        counts.current.score++;
        setScore(counts.current.score);
        setSaid(`Đúng. ${counts.current.score} điểm.`);
      } else {
        counts.current.wrong++;
        setSaid(`Sai. Đáp án đúng là: ${q.options[q.correctIndex]}.`);
      }
      clearTimeout(timer.current);
      waiting.current = true;
      timer.current = setTimeout(() => {
        if (done.current) return;
        waiting.current = false;
        setPicked(null);
        setQ(next());
      }, ok ? RIGHT_MS : WRONG_MS);
    },
    [picked, q, next],
  );

  useEffect(() => {
    if (result) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        choose(Number(e.key) - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choose, result]);

  useEffect(() => {
    if (result) resultRef.current?.focus();
  }, [result]);

  const promptPlain = q.prompt.replace(/\[[^\]]*\]/g, "");
  const announce = paused || result ? "" : promptPlain;

  const secs = Math.ceil(left / 1000);
  const state = (i: number) =>
    picked === null ? undefined : i === q.correctIndex ? "right" : i === picked ? "wrong" : "muted";

  return (
    <div data-testid="reflex-game">
      <div className="flex items-center justify-between gap-3">
        <p className="text-base font-bold tabular-nums" data-testid="reflex-score">
          Điểm: {score}
        </p>
        <div className="flex items-center gap-3">
          <p className="text-base font-bold tabular-nums" aria-hidden="true" data-testid="reflex-time">
            {secs}s
          </p>
          {!result && (
            <Button id="reflex-pause" variant="secondary" onClick={pause} data-testid="reflex-pause">
              Tạm dừng
            </Button>
          )}
        </div>
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-hair" aria-hidden="true">
        <div className="h-full rounded-full bg-sky" style={{ width: `${(left / (REFLEX_SECONDS * 1000)) * 100}%` }} />
      </div>
      <p role="status" aria-live="polite" className="sr-only" data-testid="game-live">
        {said}
      </p>
      <p aria-live="polite" className="sr-only" data-testid="reflex-announce">
        {announce ? (
          <>
            Từ mới: <span lang="ja">{announce}</span>
          </>
        ) : null}
      </p>
      {result ? (
        <Card tone="slab" className="mt-6 text-center" data-testid="reflex-result">
          <h2 ref={resultRef} tabIndex={-1} className="text-[28px] leading-[1.2] font-extrabold outline-none">Hết giờ!</h2>
          <p className="mt-2 text-[20px] font-bold tabular-nums">
            {result.score} điểm · sai {result.wrong} lần
          </p>
          <p className="mt-1 text-base text-ink-2" data-testid="reflex-record">
            {result.isBest
              ? result.previous === null
                ? "Kỷ lục đầu tiên của bạn."
                : `Kỷ lục mới! Trước đó ${result.previous} điểm.`
              : `Kỷ lục: ${result.previous ?? 0} điểm.`}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Button variant="lift" size="lg" onClick={onAgain}>
              Chơi lại
            </Button>
            <Button variant="secondary" onClick={onExit}>
              Đổi trò
            </Button>
          </div>
        </Card>
      ) : paused ? (
        <Card tone="slab" className="mt-5 text-center" data-testid="reflex-paused">
          <h2 className="text-[24px] leading-[1.2] font-extrabold">Đang tạm dừng</h2>
          <p className="mt-2 text-base text-ink-2">Thời gian đã dừng. Câu hỏi được ẩn cho đến khi bạn chơi tiếp.</p>
          <div className="mt-5 flex justify-center">
            <Button id="reflex-resume" variant="lift" size="lg" onClick={resume}>
              Chơi tiếp
            </Button>
          </div>
        </Card>
      ) : (
        <Card tone="slab" className="mt-5">
          <p className="text-center" data-testid="reflex-prompt">
            <Ruby text={q.prompt} className="text-[44px] leading-[1.7] font-bold" />
          </p>
          <ul className="mt-4 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">
            {q.options.map((o, i) => (
              <li key={i} className="flex">
                <button
                  type="button"
                  data-state={state(i)}
                  aria-disabled={picked !== null}
                  onClick={() => choose(i)}
                  className="q-opt g-opt flex min-h-14 w-full items-center gap-3 rounded-[20px] px-4 py-3 text-left"
                >
                  <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-current text-[14px] font-bold">
                    {i + 1}
                  </span>
                  <span className="min-w-0 text-[18px] leading-[1.3] font-medium [overflow-wrap:anywhere]">{o}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-center text-[14px] text-ink-2">Bấm phím 1–4 để chọn nhanh.</p>
        </Card>
      )}
    </div>
  );
}
