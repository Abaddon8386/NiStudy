"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Reveal } from "./motion/Reveal";
import { skillById, toneClass, type SkillId } from "./skills";

/**
 * Thẻ một bài trong danh sách: ô số theo màu kỹ năng, tiêu đề Nhật lớn, nghĩa Việt, dòng phụ.
 * `done` hiện dấu tích "Đã học" nhỏ (không dùng vòng số đỏ). Là một <li>; vùng bấm là cả thẻ.
 */
export function LessonCard({
  href,
  skill,
  index,
  title,
  subtitle,
  note,
  meta,
  done,
}: {
  href: string;
  skill: SkillId;
  /** Số thứ tự hiển thị (1, 2, …). */
  index: number;
  /** Tiêu đề Nhật (nhận node để dùng Ruby). */
  title: ReactNode;
  subtitle?: ReactNode;
  /** Dòng nhỏ giữa tiêu đề và nghĩa (ví dụ mẫu câu). */
  note?: ReactNode;
  meta?: ReactNode;
  /** Nhãn trạng thái hoàn thành, ví dụ "Đã học" hoặc "Đã làm 2/3". */
  done?: string | null;
}) {
  const s = skillById(skill);
  return (
    <Reveal as="li" index={Math.min(index, 6)}>
      <Link
        href={href}
        className="press flex min-h-[104px] items-start gap-4 rounded-[22px] bg-sand p-4 hover:bg-hair lg:h-full lg:bg-paper lg:hover:bg-sand"
      >
        <span
          aria-hidden="true"
          className={`flex size-12 shrink-0 items-center justify-center rounded-2xl text-[22px] leading-none font-extrabold tabular-nums ${toneClass[s.tone]}`}
        >
          {index}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[22px] leading-[1.9] font-bold [overflow-wrap:anywhere]">{title}</span>
          {note ? (
            <span lang="ja" className="font-jp block text-base leading-[1.5] text-ink-2 [overflow-wrap:anywhere]">
              {note}
            </span>
          ) : null}
          {subtitle ? <span className="mt-0.5 block text-base leading-[1.4] font-medium">{subtitle}</span> : null}
          {meta || done ? (
            <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[14px] leading-[1.4] text-ink-2">
              {meta}
              {done ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-marker px-2 py-0.5 font-bold text-ink">
                  <span aria-hidden="true">✓</span>
                  {done}
                </span>
              ) : null}
            </span>
          ) : null}
        </span>
      </Link>
    </Reveal>
  );
}
