"use client";

import type { ReactNode } from "react";
import { Button } from "./Button";
import { LessonHero } from "./LessonHero";
import { Notice } from "./Notice";
import type { SkillId } from "./skills";

export type LessonLevel = "N5" | "N4";
export const LESSON_LEVELS: LessonLevel[] = ["N5", "N4"];

/**
 * Khung dùng chung cho 5 trang danh sách bài: khối màu kỹ năng (h1, tiến độ), tab cấp độ có số bài,
 * trạng thái tải/lỗi/rỗng, lưới 1 → 2 → 3 cột. Con là các <LessonCard> (mỗi cái là một <li>).
 */
export function LessonList({
  skill,
  title,
  hint,
  level,
  onLevel,
  counts,
  progress,
  status,
  failText,
  onRetry,
  empty,
  panelLabel,
  children,
  below,
}: {
  skill: SkillId;
  title: string;
  /** Một dòng ngắn dưới tiêu đề; bỏ qua thì không hiện. */
  hint?: string;
  level: LessonLevel;
  onLevel: (l: LessonLevel) => void;
  /** Số bài mỗi cấp; null khi đang tải. N4 = 0 thì tab ghi "Sắp có". */
  counts: Record<LessonLevel, number> | null;
  progress: { done: number; total: number } | null;
  status: "loading" | "error" | "ready";
  failText: string;
  onRetry: () => void;
  /** Hiện khi đã tải xong mà cấp này chưa có bài. */
  empty: ReactNode;
  panelLabel: string;
  children: ReactNode;
  /** Khối thêm dưới lưới (ví dụ lối vào Kaiwa ở trang Nói). */
  below?: ReactNode;
}) {
  const hasItems = status === "ready" && counts !== null && counts[level] > 0;
  return (
    <main id="noi-dung" tabIndex={-1} className="mx-auto flex w-full flex-col px-4 pt-4 pb-8 lg:max-w-[1180px] lg:px-10 lg:pt-10">
      <LessonHero skill={skill} size="list" title={title} subtitle={hint} progress={hasItems ? progress : null} />

      <div role="tablist" aria-label="Cấp độ" className="mt-5 flex gap-2 lg:max-w-[460px]">
        {LESSON_LEVELS.map((l) => {
          const active = l === level;
          const n = counts?.[l];
          return (
            <button
              key={l}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => onLevel(l)}
              className={`press flex min-h-11 flex-1 items-baseline justify-center gap-2 rounded-full border-2 border-ink px-4 py-2 text-base font-bold ${
                active ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-sand"
              }`}
            >
              {l}
              {n === 0 && l === "N4" ? (
                <span className="text-[14px] font-medium">Sắp có</span>
              ) : n ? (
                <span className="text-[14px] font-medium tabular-nums">{n} bài</span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-label={panelLabel} className="mt-5">
        {status === "error" ? (
          <div>
            <Notice tone="error">{failText}</Notice>
            <Button className="mt-3" onClick={onRetry}>
              Thử lại
            </Button>
          </div>
        ) : status === "loading" ? (
          <p role="status" className="text-center text-base text-ink-2">
            Đang tải…
          </p>
        ) : !hasItems ? (
          empty
        ) : (
          <ol className="m-0 grid list-none grid-cols-1 gap-4 p-0 pb-1.5 lg:grid-cols-2 lg:gap-5 min-[1360px]:grid-cols-3">{children}</ol>
        )}
      </div>
      {below}
    </main>
  );
}
