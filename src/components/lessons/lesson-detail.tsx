"use client";

import { useCallback, useEffect, useState } from "react";
import { useCurrentUserId } from "@/components/auth/current-user";
import { loadLessonDetail, type LessonDetail, type LessonItem } from "@/lib/learning/lessons";
import { lessonProgress, type LessonLevel } from "@/lib/lessons";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { ExitLink } from "@/ui/ExitLink";
import { LessonHero, heroButtonVariant } from "@/ui/LessonHero";
import { Notice } from "@/ui/Notice";
import Link from "next/link";

type Phase =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "missing" }
  | { kind: "ready"; detail: LessonDetail; learned: Set<string> };

const shell = "mx-auto w-full max-w-[760px] px-4 pt-4 pb-10 lg:px-8 lg:pt-10";

function Status({ learned }: { learned: boolean }) {
  return learned ? (
    <span className="inline-flex shrink-0 items-center gap-1 text-[14px] leading-[1.3] font-bold text-good">
      <span aria-hidden="true">✓</span>Đã học
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center gap-1 text-[14px] leading-[1.3] font-medium text-ink-2">
      <span aria-hidden="true">○</span>Chưa học
    </span>
  );
}

function Row({ item }: { item: LessonItem }) {
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span lang="ja" className="font-jp block text-[22px] leading-[1.4] font-bold [overflow-wrap:anywhere]">
          {item.text}
        </span>
        {item.reading && item.reading !== item.text ? (
          <span lang="ja" className="font-jp block text-base text-ink-2">
            {item.reading}
          </span>
        ) : null}
        <span className="block text-base">
          {item.hanViet ? <span className="font-bold uppercase">{item.hanViet}</span> : null}
          {item.hanViet && item.meaning ? " · " : null}
          {item.meaning}
        </span>
      </span>
      <Status learned={item.learned} />
    </>
  );
  const cls = "flex min-h-11 items-start gap-3 py-3";
  return (
    <li data-item={item.id} data-learned={item.learned ? "true" : "false"} className="border-b border-hair last:border-b-0">
      {item.pointId ? (
        <Link href={`/ngu-phap/${encodeURIComponent(item.pointId)}`} className={`${cls} underline-offset-4 hover:underline`}>
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}

function Group({ title, items }: { title: string; items: LessonItem[] }) {
  if (items.length === 0) return null;
  const done = items.filter((i) => i.learned).length;
  return (
    <Card tone="slab" as="section" aria-label={title} data-group={title}>
      <h2 className="text-[22px] leading-[1.25] font-extrabold">
        {title} <span className="text-base font-medium text-ink-2 tabular-nums">· {done}/{items.length}</span>
      </h2>
      <ul className="m-0 mt-2 list-none p-0">
        {items.map((i) => (
          <Row key={i.id} item={i} />
        ))}
      </ul>
    </Card>
  );
}

/** /lo-trinh/[level]/[bai]: tiến độ bài, ba nhóm mục, nút luyện, bài trước/sau. */
export function LessonDetailView({ level, number }: { level: LessonLevel; number: number }) {
  const userId = useCurrentUserId();
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });

  const load = useCallback(async () => {
    if (!userId) return;
    setPhase({ kind: "loading" });
    const r = await loadLessonDetail(userId, level, number);
    if (!r.ok) return setPhase({ kind: "error" });
    setPhase(r.data ? { kind: "ready", detail: r.data, learned: r.learned } : { kind: "missing" });
  }, [userId, level, number]);

  useEffect(() => {
    // Tải dữ liệu khi vào trang hoặc đổi bài.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const back = <ExitLink href="/lo-trinh" />;

  if (phase.kind === "loading") {
    return (
      <main id="noi-dung" tabIndex={-1} className={shell} aria-busy="true">
        <h1 className="sr-only">
          {level} · Bài {number}
        </h1>
        <p role="status" className="py-24 text-center text-base text-ink-2">
          Đang tải bài…
        </p>
      </main>
    );
  }

  if (phase.kind === "error") {
    return (
      <main id="noi-dung" tabIndex={-1} className={shell}>
        <header>{back}</header>
        <h1 className="sr-only">
          {level} · Bài {number}
        </h1>
        <div className="mt-6">
          <Notice tone="error">Chưa tải được bài này. Kiểm tra kết nối mạng rồi thử lại.</Notice>
          <Button className="mt-3" onClick={() => void load()}>
            Thử lại
          </Button>
        </div>
      </main>
    );
  }

  if (phase.kind === "missing") {
    return (
      <main id="noi-dung" tabIndex={-1} className={shell}>
        <header>{back}</header>
        <div className="px-4 py-16 text-center">
          <h1 className="text-[24px] leading-snug font-bold">Không có bài này</h1>
          <p className="mt-2 text-base text-ink-2">
            {level} chưa có Bài {number}.
          </p>
          <Button variant="lift" size="lg" className="mt-6" href="/lo-trinh">
            Về lộ trình
          </Button>
        </div>
      </main>
    );
  }

  const { detail, learned } = phase;
  const { lesson, items } = detail;
  const p = lessonProgress(lesson, learned);
  const slug = level.toLowerCase();
  const practicable = lesson.ids.vocab.length + lesson.ids.kanji.length > 0;
  return (
    <main id="noi-dung" tabIndex={-1} className={shell}>
      <header>{back}</header>
      <div className="mt-2 flex flex-col gap-5">
        <LessonHero
          skill="lo-trinh"
          size="detail"
          eyebrow={`Lộ trình ${level}`}
          title={`${level} · Bài ${number}`}
          subtitle={
            <span data-testid="lesson-progress" className="tabular-nums">
              {p.done}/{p.total} mục đã học ({p.pct}%)
            </span>
          }
        >
          {practicable ? (
            <Button variant={heroButtonVariant("lo-trinh")} href={`/luyen-tu?bai=${lesson.id}`}>
              Luyện bài này
            </Button>
          ) : null}
        </LessonHero>
        <Group title="Kanji" items={items.kanji} />
        <Group title="Từ vựng" items={items.vocab} />
        <Group title="Ngữ pháp" items={items.grammar} />
        <nav aria-label="Chuyển bài" className="flex flex-wrap items-center justify-between gap-3">
          {number > 1 ? (
            <Button variant="secondary" href={`/lo-trinh/${slug}/${number - 1}`}>
              <span aria-hidden="true">←</span> Bài trước
            </Button>
          ) : (
            <span />
          )}
          {number < detail.lessonCount ? (
            <Button variant="secondary" href={`/lo-trinh/${slug}/${number + 1}`}>
              Bài sau <span aria-hidden="true">→</span>
            </Button>
          ) : null}
        </nav>
      </div>
    </main>
  );
}
