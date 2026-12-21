"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useCurrentUserId } from "@/components/auth/current-user";
import { ProgressRing } from "@/components/lessons/progress-ring";
import { loadLessonsOverview, type LessonsOverview } from "@/lib/learning/lessons";
import { continueTarget, type LessonLevel } from "@/lib/lessons";
import { skillById, toneClass } from "@/ui/skills";

/** Lối "Tiếp tục lộ trình" ở trang chính. Tải sau khi số liệu chính đã hiện; lỗi/offline/quá giờ thì không hiện gì. */
export function LessonContinue({ level }: { level: LessonLevel | null }) {
  const userId = useCurrentUserId();
  const [overview, setOverview] = useState<LessonsOverview | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void loadLessonsOverview(userId)
      .then((r) => {
        if (!cancelled && r.ok) setOverview(r.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const lv: LessonLevel = level ?? "N5";
  const target = useMemo(() => (overview ? continueTarget(overview.cards, overview.learned, lv) : null), [overview, lv]);
  if (!target) return null;

  const skill = skillById("lo-trinh");
  const next = target.kind === "next";
  return (
    <section aria-label="Tiếp tục lộ trình">
      <Link
        href={next ? `/lo-trinh/${lv.toLowerCase()}/${target.number}` : "/lo-trinh"}
        data-testid="home-lesson-continue"
        className="press-3d flex min-h-[88px] items-center gap-4 rounded-[22px] border-2 border-ink bg-paper p-4"
      >
        <span
          aria-hidden="true"
          lang="ja"
          className={`grid size-14 shrink-0 place-items-center rounded-2xl font-kanji text-[34px] leading-none font-semibold ${toneClass[skill.tone]}`}
        >
          {skill.glyph}
        </span>
        <span className="min-w-0 flex-1">
          {next ? (
            <>
              <span className="block text-[20px] leading-[1.2] font-extrabold">
                Lộ trình {lv} · <span className="whitespace-nowrap">Bài {target.number}</span>
              </span>
              <span className="block text-base text-ink-2 tabular-nums">
                {target.done}/{target.total} mục đã học
              </span>
            </>
          ) : (
            <span className="block text-[20px] leading-[1.2] font-extrabold">Đã đi hết lộ trình {lv}</span>
          )}
        </span>
        {next ? (
          <ProgressRing pct={target.pct} size={56} />
        ) : (
          <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-good text-[24px] font-bold text-white">
            ✓
          </span>
        )}
      </Link>
    </section>
  );
}
