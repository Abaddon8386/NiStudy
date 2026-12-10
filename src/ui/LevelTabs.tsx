"use client";

import { LESSON_LEVELS, levelTabCaption, type LessonLevel } from "./level-tabs-model";
import { skillById, toneClass, toneEdge, type SkillId } from "./skills";

/**
 * Tab cấp N5/N4 dùng chung cho Ngữ pháp, Đọc, Nghe, Nói, Kaiwa. Mỗi tab là một con dấu: tên cấp to đậm trong khung
 * bo, số bài ở dòng dưới. Tab đang chọn mang màu kỹ năng của trang và lún (.press-3d). `done` chỉ áp cho cấp đang chọn.
 */
export function LevelTabs({
  skill,
  level,
  onLevel,
  counts,
  done,
}: {
  skill: SkillId;
  level: LessonLevel;
  onLevel: (l: LessonLevel) => void;
  counts: Record<LessonLevel, number> | null;
  done: number | null;
}) {
  const tone = skillById(skill).tone;
  return (
    <div role="tablist" aria-label="Cấp độ" className="mt-5 mb-1.5 flex gap-3 lg:max-w-[460px]">
      {LESSON_LEVELS.map((l) => {
        const active = l === level;
        const caption = levelTabCaption(l, counts?.[l], active ? done : null);
        return (
          <button
            key={l}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onLevel(l)}
            style={active ? ({ "--press-edge": toneEdge[tone] } as React.CSSProperties) : undefined}
            className={`min-h-11 flex-1 rounded-[20px] border-2 border-ink p-1 text-center ${
              active ? `press-3d ${toneClass[tone]}` : "press bg-paper text-ink hover:bg-sand"
            }`}
          >
            <span className="flex flex-col items-center justify-center rounded-2xl border-2 border-current/35 px-2 py-1.5">
              <span className="text-[26px] leading-[1.1] font-extrabold">{l}</span>
              {caption ? (
                <span className={`mt-0.5 text-[14px] leading-[1.3] font-medium tabular-nums ${active ? "" : "text-ink-2"}`}>{caption}</span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
