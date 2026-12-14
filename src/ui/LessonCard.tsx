"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Reveal } from "./motion/Reveal";
import { skillById, toneClass, type SkillId } from "./skills";
import "./lesson.css";

/**
 * Thẻ một bài: giấy dày (viền mực, bóng đáy đặc, nhấn lún), dải màu kỹ năng chứa số thứ tự lớn, tiêu đề Nhật, nghĩa Việt.
 * `done` hiện nhãn "Đã học" và dấu triện nhỏ 済 ở góc. Là một <li>; vùng bấm là cả thẻ.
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
    <Reveal as="li" index={Math.min(index, 6)} className="flex">
      <Link
        href={href}
        className="lesson-card press-3d relative flex min-h-[112px] w-full items-stretch overflow-hidden rounded-[22px] border-2 border-ink bg-paper"
      >
        {/* Dải màu kỹ năng chứa số thứ tự lớn. */}
        <span
          aria-hidden="true"
          className={`lesson-card-num flex w-16 shrink-0 items-start justify-center pt-4 text-[30px] leading-none font-extrabold lg:w-[72px] lg:text-[34px] ${toneClass[s.tone]}`}
        >
          {index}
        </span>
        <span className={`min-w-0 flex-1 p-4 ${done ? "pr-14" : "pr-5"}`}>
          <span className="block text-[22px] leading-[1.9] font-bold [overflow-wrap:anywhere]">{title}</span>
          {note ? (
            <span
              lang="ja"
              title={typeof note === "string" ? note : undefined}
              className="font-jp line-clamp-2 text-base leading-[1.5] text-ink-2 [overflow-wrap:anywhere]"
            >
              {note}
            </span>
          ) : null}
          {subtitle ? <span className="mt-0.5 block text-base leading-[1.4] font-medium">{subtitle}</span> : null}
          {meta || done ? (
            <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[14px] leading-[1.4] text-ink-2">
              {meta}
              {done ? (
                // Dấu 済 đã báo "xong"; chữ chỉ hiện khi mang thêm thông tin (điểm, số câu), còn lại để trình đọc màn hình.
                <span className={/\d/.test(done) ? "rounded-lg bg-marker px-2 py-0.5 font-bold text-ink" : "sr-only"}>{done}</span>
              ) : null}
            </span>
          ) : null}
        </span>
        {done ? (
          <span
            aria-hidden="true"
            data-glyph="済"
            className="lesson-seal font-kanji pointer-events-none absolute top-3 right-3 grid size-10 place-items-center rounded-[10px] border-2 border-seal text-[22px] leading-none font-semibold text-seal after:content-[attr(data-glyph)]"
          />
        ) : null}
      </Link>
    </Reveal>
  );
}
