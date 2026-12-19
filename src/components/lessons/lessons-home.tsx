"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useCurrentUserId } from "@/components/auth/current-user";
import { loadLessonsOverview, type LessonsOverview } from "@/lib/learning/lessons";
import { fetchProfile } from "@/lib/profile/settings";
import { buildLessons, lessonProgress, nextLesson, type LessonLevel } from "@/lib/lessons";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { EmptyState } from "@/ui/EmptyState";
import { LessonHero } from "@/ui/LessonHero";
import { LEVEL_PANEL_ID, LevelTabs, levelTabId } from "@/ui/LevelTabs";
import { Notice } from "@/ui/Notice";
import { Reveal } from "@/ui/motion/Reveal";
import { ProgressRing } from "./progress-ring";

type Phase = { kind: "loading" } | { kind: "error" } | { kind: "ready"; data: LessonsOverview };

/** /lo-trinh: các bài của cấp đang chọn, vòng % và lối "Tiếp tục: Bài k". Cần mạng (đọc từ máy chủ). */
export function LessonsHome() {
  const userId = useCurrentUserId();
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [profileLevel, setProfileLevel] = useState<LessonLevel | null>(null);
  const [picked, setPicked] = useState<LessonLevel | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setPhase({ kind: "loading" });
    const [r, lv] = await Promise.all([
      loadLessonsOverview(userId),
      // Lỗi đọc hồ sơ chỉ làm mất tab mặc định theo cấp độ.
      fetchProfile()
        .then((p) => (p.ok && (p.data.profile.level === "N5" || p.data.profile.level === "N4") ? p.data.profile.level : null))
        .catch(() => null),
    ]);
    setProfileLevel(lv);
    setPhase(r.ok ? { kind: "ready", data: r.data } : { kind: "error" });
  }, [userId]);

  useEffect(() => {
    // Tải dữ liệu khi vào trang.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const level: LessonLevel = picked ?? profileLevel ?? "N5";
  const ready = phase.kind === "ready" ? phase.data : null;
  const byLevel = useMemo(
    () => (ready ? { N5: buildLessons(ready.cards, "N5"), N4: buildLessons(ready.cards, "N4") } : null),
    [ready],
  );
  const lessons = byLevel?.[level] ?? [];
  const learned = ready?.learned ?? new Set<string>();
  const completed = lessons.filter((l) => lessonProgress(l, learned).complete).length;
  const counts = byLevel ? { N5: byLevel.N5.length, N4: byLevel.N4.length } : null;
  const next = ready ? nextLesson(lessons, learned) : null;
  const hasItems = lessons.length > 0;

  return (
    <main id="noi-dung" tabIndex={-1} className="mx-auto flex w-full flex-col px-4 pt-4 pb-8 lg:max-w-[1180px] lg:px-10 lg:pt-10">
      <LessonHero
        skill="lo-trinh"
        size="list"
        title="Lộ trình"
        subtitle="Học từng bài nhỏ theo đúng thứ tự."
        progress={ready && hasItems ? { done: completed, total: lessons.length } : null}
        progressLabel={level}
      />
      <LevelTabs skill="lo-trinh" level={level} onLevel={setPicked} counts={counts} done={ready ? completed : null} />

      <div role="tabpanel" id={LEVEL_PANEL_ID} aria-labelledby={levelTabId(level)} aria-label={`Lộ trình ${level}`} className="mt-5">
        {phase.kind === "error" ? (
          <div>
            <Notice tone="error">Chưa tải được lộ trình. Kiểm tra kết nối mạng rồi thử lại.</Notice>
            <Button className="mt-3" onClick={() => void load()}>
              Thử lại
            </Button>
          </div>
        ) : phase.kind === "loading" ? (
          <p role="status" className="text-center text-base text-ink-2">
            Đang tải…
          </p>
        ) : !hasItems ? (
          <EmptyState
            scene="lo-trinh"
            title={level === "N4" ? "Lộ trình N4 sắp có" : "Lộ trình đang được soạn"}
            body={level === "N4" ? "Bạn có thể bắt đầu với lộ trình N5 trước." : "Khi có bài đã duyệt, các bài sẽ hiện ở đây."}
          />
        ) : (
          <div className="flex flex-col gap-5">
            <Card tone="slab" data-testid="lesson-continue" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {next ? (
                <>
                  <div>
                    <p className="text-[24px] leading-[1.2] font-extrabold">
                      Tiếp tục: Bài {next.number}
                    </p>
                    <p className="mt-1 text-base text-ink-2 tabular-nums">
                      {level} · {lessonProgress(next, learned).done}/{next.total} mục đã học
                    </p>
                  </div>
                  <Button variant="lift" size="lg" href={`/lo-trinh/${level.toLowerCase()}/${next.number}`}>
                    Vào Bài {next.number}
                  </Button>
                </>
              ) : (
                <div>
                  <p className="text-[24px] leading-[1.2] font-extrabold">Bạn đã học xong mọi bài {level}.</p>
                  <p className="mt-1 text-base text-ink-2">Ôn lại các bài bất cứ lúc nào, hoặc sang phần Kiểm tra.</p>
                </div>
              )}
            </Card>
            <ol className="m-0 grid list-none grid-cols-1 gap-4 p-0 pb-1.5 sm:grid-cols-2 lg:gap-5 min-[1360px]:grid-cols-3">
              {lessons.map((l, i) => {
                const p = lessonProgress(l, learned);
                return (
                  <Reveal as="li" key={l.id} index={Math.min(i, 6)} className="flex">
                    <Link
                      href={`/lo-trinh/${level.toLowerCase()}/${l.number}`}
                      data-lesson={l.id}
                      data-complete={p.complete ? "true" : "false"}
                      className="press-3d relative flex min-h-[96px] w-full items-center gap-4 rounded-[22px] border-2 border-ink bg-paper p-4"
                    >
                      <ProgressRing pct={p.pct} complete={p.complete} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[22px] leading-[1.2] font-bold">Bài {l.number}</span>
                        <span className="block text-base text-ink-2 tabular-nums">
                          {p.done}/{p.total} mục
                        </span>
                      </span>
                      {p.complete ? (
                        <span className="rounded-full bg-good px-3 py-1 text-[14px] leading-[1.3] font-bold text-white">
                          <span aria-hidden="true">✓ </span>Xong
                        </span>
                      ) : null}
                    </Link>
                  </Reveal>
                );
              })}
            </ol>
          </div>
        )}
      </div>
    </main>
  );
}

