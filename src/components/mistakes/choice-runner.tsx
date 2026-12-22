"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { buttonClasses } from "@/ui/button-styles";
import { ExitLink } from "@/ui/ExitLink";
import "@/ui/q-opt.css";

export interface ChoiceView {
  instruction: string;
  /** Phần đề (chữ Nhật/ruby/cloze) đã dựng sẵn. */
  stem: ReactNode;
  options: string[];
  optionsLang: "ja" | "vi";
  correct: number;
  explain?: string | null;
  translation?: string | null;
  /** Hiện sau khi trả lời (vd. liên kết về bài học). */
  extra?: ReactNode;
  /** Hiện phía trên thẻ đề (vd. đoạn văn của câu đọc). */
  above?: ReactNode;
}

/**
 * Làm lần lượt các câu trắc nghiệm, báo đúng/sai ngay (kiểu `.q-opt` của trắc nghiệm). Không đồng hồ, không lưu điểm:
 * nơi dùng tự quyết việc lưu qua `onAnswer`. Phím 1 đến 4 chọn, Enter sang câu tiếp.
 */
export function ChoiceRunner<T>({
  items,
  view,
  onAnswer,
  onDone,
  exitHref,
  label,
}: {
  items: readonly T[];
  view: (item: T, answered: boolean) => ChoiceView;
  onAnswer?: (item: T, correct: boolean) => void;
  /** `results[i]` là true nếu câu i trả lời đúng. */
  onDone: (results: boolean[]) => void;
  exitHref: string;
  label: string;
}) {
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const results = useRef<boolean[]>([]);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const promptRef = useRef<HTMLDivElement>(null);
  const item = items[index];
  const answered = chosen !== null;
  const v = item !== undefined ? view(item, answered) : null;
  const total = items.length;

  const choose = useCallback(
    (i: number) => {
      if (!v || chosen !== null || i < 0 || i >= v.options.length) return;
      const ok = i === v.correct;
      results.current[index] = ok;
      setChosen(i);
      onAnswer?.(items[index], ok);
    },
    [v, chosen, index, items, onAnswer],
  );

  const next = useCallback(() => {
    if (chosen === null) return;
    if (index + 1 >= total) onDone(results.current.slice());
    else {
      setIndex(index + 1);
      setChosen(null);
    }
  }, [chosen, index, total, onDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        choose(Number(e.key) - 1);
      } else if (e.key === "Enter" && chosen !== null) {
        if ((e.target as HTMLElement | null)?.closest("button, a")) return;
        e.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choose, next, chosen]);

  useEffect(() => {
    if (answered) nextBtn.current?.focus();
  }, [answered]);
  useEffect(() => {
    promptRef.current?.focus({ preventScroll: true });
  }, [index]);

  if (!v) return null;
  const right = answered && chosen === v.correct;
  const optText = v.optionsLang === "ja" ? "font-jp text-[20px] leading-[1.3] font-medium" : "text-[18px] leading-[1.3] font-medium";

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-3">
        <ExitLink href={exitHref} compact />
        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={index}
          className="h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-hair"
        >
          <div className="progress-fill h-full rounded-full bg-teal" style={{ width: `${(index / total) * 100}%` }} />
        </div>
        <p aria-live="polite" className="min-w-14 text-right text-base font-bold tabular-nums">
          <span className="sr-only">Câu </span>
          {index + 1} / {total}
        </p>
      </header>

      {v.above}

      <div
        key={index}
        ref={promptRef}
        tabIndex={-1}
        role="group"
        aria-label={`Câu ${index + 1} trên ${total}`}
        className="card-in flex flex-col items-center rounded-[28px] bg-paper px-3 py-5 text-center focus-visible:outline-none!"
      >
        <p className="text-[15px] font-bold text-ink-2">{v.instruction}</p>
        <div className="mt-3 w-full">{v.stem}</div>
      </div>

      <div role="group" aria-label="Các lựa chọn" className="grid gap-3.5">
        {v.options.map((opt, i) => {
          const isRight = answered && i === v.correct;
          const isWrong = answered && i === chosen && i !== v.correct;
          return (
            <button
              key={i}
              type="button"
              onClick={() => choose(i)}
              aria-disabled={answered}
              aria-keyshortcuts={String(i + 1)}
              data-testid="choice-option"
              data-state={isRight ? "right" : isWrong ? "wrong" : answered ? "muted" : undefined}
              className={`q-opt flex min-h-14 w-full items-center gap-3 rounded-[20px] px-4 py-2 text-left ${answered ? "cursor-default" : ""}`}
            >
              <span lang={v.optionsLang === "ja" ? "ja" : undefined} className={`min-w-0 flex-1 break-words ${optText}`}>
                {opt}
              </span>
              {isRight ? (
                <>
                  <span aria-hidden="true" className="flex size-7 flex-none items-center justify-center rounded-full bg-good text-base font-bold text-white">
                    ✓
                  </span>
                  <span className="flex-none rounded-full bg-paper px-3 py-0.5 text-base font-bold">Đáp án đúng</span>
                </>
              ) : null}
              {isWrong ? (
                <>
                  <span aria-hidden="true" className="flex size-7 flex-none items-center justify-center rounded-full bg-bad text-base font-bold text-white">
                    ✕
                  </span>
                  <span className="flex-none rounded-full bg-paper px-3 py-0.5 text-base font-bold">Bạn chọn</span>
                </>
              ) : null}
            </button>
          );
        })}
      </div>

      <div aria-live="assertive" data-testid="choice-feedback" className="min-h-7 text-[20px] font-bold">
        {answered ? (
          right ? (
            <p className="text-good">
              <span aria-hidden="true">✓ </span>Đúng!
            </p>
          ) : (
            <p className="text-bad">
              <span aria-hidden="true">✕ </span>Sai. Đáp án đúng: <span lang={v.optionsLang === "ja" ? "ja" : undefined}>{v.options[v.correct]}</span>
            </p>
          )
        ) : null}
      </div>
      {answered && (v.explain || v.translation) ? (
        <div className="flex flex-col gap-1 text-base">
          {v.explain ? <p>{v.explain}</p> : null}
          {v.translation ? <p className="text-ink-2">Nghĩa: {v.translation}</p> : null}
        </div>
      ) : null}
      {answered ? v.extra : null}

      <div className="min-h-14">
        {answered ? (
          <button ref={nextBtn} type="button" onClick={next} className={buttonClasses("primary", "lg", "w-full")}>
            {index + 1 >= total ? "Xem kết quả" : "Câu tiếp"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
