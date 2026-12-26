"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { QuizCard } from "@/lib/domain/quiz";
import { formatTime, buildMatchBoard, initialMatch, isBoardDone, tapTile, type MatchState, type MatchTile } from "@/lib/games/words";
import { recordMatch } from "@/lib/games/records";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Ruby } from "@/ui/Ruby";
import "@/ui/q-opt.css";
import "./games.css";

interface Result {
  ms: number;
  mistakes: number;
  isBest: boolean;
  previous: number | null;
}

/** Ghép thẻ: 6 cặp (12 ô); chạm một ô rồi ô cặp. Đồng hồ đếm lên; kết thúc ghi kỷ lục thời gian. */
export function MatchGame({
  cards,
  recordId,
  userId,
  onAgain,
  onExit,
}: {
  cards: QuizCard[];
  recordId: string;
  userId: string | null;
  onAgain: () => void;
  onExit: () => void;
}) {
  const [board] = useState<MatchTile[]>(() => buildMatchBoard(cards, Math.random));
  const [state, setState] = useState<MatchState>(initialMatch);
  const [wrong, setWrong] = useState<string[]>([]);
  const [said, setSaid] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const start = useRef(0);
  const resultRef = useRef<HTMLHeadingElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const tick = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  useEffect(() => {
    if (result) resultRef.current?.focus();
  }, [result]);

  useEffect(() => {
    start.current = performance.now();
    tick.current = setInterval(() => setElapsed(performance.now() - start.current), 100);
    return () => {
      clearInterval(tick.current);
      clearTimeout(timer.current);
    };
  }, []);

  const tap = useCallback(
    (key: string) => {
      if (result) return;
      const r = tapTile(board, state, key);
      if (r.outcome === "ignored") return;
      setState(r.state);
      if (r.outcome === "match") {
        setWrong([]);
        const n = r.state.matched.size;
        if (isBoardDone(board, r.state)) {
          clearInterval(tick.current);
          const ms = Math.round(performance.now() - start.current);
          const rec = recordMatch(userId, recordId, ms);
          setResult({ ms, mistakes: r.state.mistakes, ...rec });
          setSaid(`Xong. Ghép đủ ${n} cặp trong ${formatTime(ms)}, sai ${r.state.mistakes} lần.`);
        } else setSaid(`Đúng. Đã ghép ${n} trên ${board.length / 2} cặp.`);
      } else if (r.outcome === "mismatch") {
        setSaid("Sai, hai ô không phải một cặp.");
        setWrong([key, r.other!]);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setWrong([]), 160);
      }
    },
    [board, state, result, userId, recordId],
  );

  const total = board.length / 2;
  return (
    <div data-testid="match-game">
      <div className="flex items-center justify-between gap-3">
        <p className="text-base font-bold tabular-nums" data-testid="match-progress">
          {state.matched.size}/{total} cặp
        </p>
        <p className="text-base font-bold tabular-nums" aria-hidden="true" data-testid="match-timer">
          {formatTime(result ? result.ms : elapsed)}
        </p>
      </div>
      <p role="status" aria-live="polite" className="sr-only" data-testid="game-live">
        {said}
      </p>
      <ul className="mt-4 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4">
        {board.map((t) => {
          const done = state.matched.has(t.pairId);
          const picked = state.picked === t.key;
          const isWrong = wrong.includes(t.key);
          return (
            <li key={t.key} className="flex">
              <button
                type="button"
                data-tile={t.pairId}
                data-side={t.side}
                data-matched={done ? "true" : undefined}
                data-state={isWrong ? "wrong" : undefined}
                aria-pressed={done ? undefined : picked}
                disabled={done || !!result}
                onClick={() => tap(t.key)}
                className="q-opt g-tile relative flex min-h-[76px] w-full flex-col items-center justify-center rounded-[20px] px-3 py-3 text-center"
              >
                {t.side === "jp" ? (
                  <Ruby text={t.text} className="text-[24px] leading-[1.7] font-bold" />
                ) : (
                  <span className="text-[16px] leading-[1.3] font-medium [overflow-wrap:anywhere]">{t.text}</span>
                )}
                {done ? (
                  <>
                    <span aria-hidden="true" className="absolute top-1.5 right-2.5 text-[16px] font-bold text-teal">
                      ✓
                    </span>
                    <span className="sr-only">(đã ghép)</span>
                  </>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
      {result ? (
        <Card tone="slab" className="mt-6 text-center" data-testid="match-result">
          <h2 ref={resultRef} tabIndex={-1} className="text-[28px] leading-[1.2] font-extrabold outline-none">Xong rồi!</h2>
          <p className="mt-2 text-[20px] font-bold tabular-nums">
            {formatTime(result.ms)} · sai {result.mistakes} lần
          </p>
          <p className="mt-1 text-base text-ink-2" data-testid="match-record">
            {result.isBest
              ? result.previous === null
                ? "Kỷ lục đầu tiên của bạn."
                : `Kỷ lục mới! Trước đó ${formatTime(result.previous)}.`
              : `Kỷ lục: ${formatTime(result.previous ?? result.ms)}.`}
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
      ) : null}
    </div>
  );
}
