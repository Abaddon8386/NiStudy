"use client";

import { Cloze } from "@/components/grammar/cloze";
import type { MockQuestion } from "@/lib/mock-test";
import { Ruby } from "@/ui/Ruby";

/** Phần đề của một câu (dùng cả lúc làm bài và lúc xem lại). */
export function Stem({ q, showRuby, reveal = false }: { q: MockQuestion; showRuby: boolean; reveal?: boolean }) {
  switch (q.kind) {
    case "vocab-reading":
      return (
        <span lang="ja" className="block font-jp mt-1 text-[36px] leading-[1.4] font-bold [overflow-wrap:anywhere]">
          {q.stem}
        </span>
      );
    case "vocab-meaning":
      return (
        <>
          <span lang="ja" className="block font-jp mt-1 text-[36px] leading-[1.4] font-bold [overflow-wrap:anywhere]">
            {q.stem}
          </span>
          {q.stemNote ? (
            <span lang="ja" className="block font-jp text-[20px] leading-[1.4] text-ink-2">
              {q.stemNote}
            </span>
          ) : null}
        </>
      );
    case "vocab-context":
      return (
        <span lang="ja" className="block font-jp mt-1 text-[24px] leading-[2.1] [overflow-wrap:anywhere]">
          {reveal && q.fill ? (
            <Cloze prompt={q.stem} fill={q.fill.word} fillMarkup={q.fill.markup} hideRuby={!showRuby} />
          ) : (
            <Cloze prompt={q.stem} hideRuby={!showRuby} />
          )}
        </span>
      );
    case "grammar-cloze":
      return (
        <span className="block mt-1 text-[24px] leading-[2.1] [overflow-wrap:anywhere]">
          <Cloze prompt={q.stem} hideRuby={!showRuby} />
        </span>
      );
    default:
      return (
        <span className="block mt-1 text-[22px] leading-[2.1] [overflow-wrap:anywhere]">
          <Ruby text={q.stem} hide={!showRuby} />
        </span>
      );
  }
}

/** Một câu trắc nghiệm: nhóm radio có nhãn, KHÔNG hiện đúng/sai. */
export function QuestionCard({
  q,
  number,
  value,
  onPick,
  showRuby,
}: {
  q: MockQuestion;
  number: number;
  value: number | undefined;
  onPick: (index: number) => void;
  showRuby: boolean;
}) {
  return (
    <fieldset
      data-testid="mock-question"
      className="m-0 min-w-0 rounded-[22px] border-0 bg-sand p-4 lg:bg-paper lg:p-5"
    >
      <legend className="float-left w-full p-0">
        <span className="block text-[14px] font-bold text-ink-2">
          Câu {number}. {q.instruction}
        </span>
        <Stem q={q} showRuby={showRuby} />
      </legend>
      <div className="clear-both grid grid-cols-1 gap-2 pt-3 sm:grid-cols-2">
        {q.options.map((o, i) => {
          const checked = value === i;
          return (
            <label
              key={i}
              className={`press flex min-h-12 cursor-pointer items-center gap-3 rounded-[20px] border-2 border-ink px-4 py-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink ${
                checked ? "bg-marker" : "bg-paper hover:bg-hair"
              }`}
            >
              <input
                type="radio"
                name={q.id}
                value={i}
                checked={checked}
                onChange={() => onPick(i)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-ink text-[14px] font-bold ${
                  checked ? "bg-ink text-paper" : "bg-paper"
                }`}
              >
                {checked ? "✓" : ""}
              </span>
              <span
                lang={q.optionsLang}
                className={q.optionsLang === "ja" ? "font-jp text-[20px] leading-[1.4] font-medium" : "text-[18px] leading-[1.3] font-medium"}
              >
                {o}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
