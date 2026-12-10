import type { ReactNode } from "react";
import { Art } from "@/components/art/Art";
import type { ButtonVariant } from "./button-styles";
import { heroProgressText } from "./level-tabs-model";
import { skillById, toneClass, type SkillId } from "./skills";
import "./lesson.css";

/** Nút chính trên khối màu: nền marker thì dùng nút ink, còn lại dùng nút vàng onHero. */
export function heroButtonVariant(skill: SkillId): ButtonVariant {
  return skillById(skill).tone === "marker" ? "primary" : "onHero";
}

/**
 * Khối màu đầu trang danh sách hoặc chi tiết bài: màu và chữ Nhật lớn lấy từ `skills.ts`.
 * `size="list"`: h1 lớn + thanh tiến độ "x/y bài". `size="detail"`: tiêu đề bài; `ruby` nới dòng cho furigana.
 * `children` là vùng hành động chính.
 */
export function LessonHero({
  skill,
  eyebrow,
  title,
  titleLang,
  subtitle,
  size = "detail",
  ruby = false,
  progress,
  progressLabel,
  children,
}: {
  skill: SkillId;
  eyebrow?: ReactNode;
  title: ReactNode;
  titleLang?: "ja";
  subtitle?: ReactNode;
  size?: "list" | "detail";
  ruby?: boolean;
  progress?: { done: number; total: number } | null;
  /** Nhãn trước tiến độ, ví dụ cấp đang xem: "N5 · 1/20 bài". */
  progressLabel?: string;
  children?: ReactNode;
}) {
  const s = skillById(skill);
  const pct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
  const h1 =
    size === "list"
      ? "text-[40px] leading-[1.1] font-extrabold lg:text-[56px]"
      : `text-[32px] font-extrabold lg:text-[40px] ${ruby ? "leading-[1.8]" : "leading-[1.25]"}`;
  const list = size === "list";
  return (
    <header
      data-skill={skill}
      className={`lesson-hero slab relative isolate overflow-hidden rounded-[28px] p-6 lg:p-8 ${list ? "pt-[176px] lg:min-h-[280px]" : "pt-[132px]"} lg:pt-8 ${toneClass[s.tone]}`}
    >
      {/* Tranh vẽ của kỹ năng: dải trên ở điện thoại, nửa phải ở máy tính; mờ dần vào nền khối màu để chữ luôn đọc rõ. */}
      <Art
        scene={skill}
        className={`art-fade-hero absolute inset-x-0 top-0 -z-10 ${list ? "h-[156px]" : "h-[112px]"} lg:inset-y-0 lg:right-0 lg:left-auto lg:h-auto ${list ? "lg:w-[52%]" : "lg:w-[44%]"}`}
      />
      {/* Chữ Nhật khổng lồ mờ làm nền (pseudo-element: không thành văn bản trên trang). */}
      <span
        aria-hidden="true"
        data-glyph={s.glyph}
        className={`lesson-hero-glyph font-kanji pointer-events-none absolute -z-10 leading-none font-semibold select-none after:content-[attr(data-glyph)] ${list ? "lesson-hero-glyph-list" : ""}`}
      />
      <div className={`relative ${list ? "lg:max-w-[54%]" : "lg:max-w-[60%]"}`}>
        {eyebrow ? <p className="text-[14px] leading-[1.4] font-bold tracking-wide">{eyebrow}</p> : null}
        <h1 lang={titleLang} className={`${titleLang === "ja" ? "font-jp" : ""} ${eyebrow ? (ruby ? "mt-4" : "mt-2") : ""} [overflow-wrap:anywhere] ${h1}`.trim()}>
          {title}
        </h1>
        {subtitle ? <p className="mt-2 max-w-[56ch] text-[18px] leading-[1.4] font-semibold lg:text-[20px]">{subtitle}</p> : null}
        {progress ? (
          <div className="mt-5 max-w-[420px]">
            <p className="text-base font-bold tabular-nums">
              {heroProgressText(progress.done, progress.total, progressLabel)}
            </p>
            <div
              role="progressbar"
              aria-label="Tiến độ"
              aria-valuemin={0}
              aria-valuemax={progress.total}
              aria-valuenow={progress.done}
              className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-current/25"
            >
              <div className={`h-full rounded-full ${s.tone === "marker" ? "bg-ink" : "bg-marker"}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        ) : null}
        {children ? <div className="mt-5 flex flex-wrap items-center gap-3 empty:hidden">{children}</div> : null}
      </div>
    </header>
  );
}
