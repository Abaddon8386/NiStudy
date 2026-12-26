"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useCurrentUserId } from "@/components/auth/current-user";
import type { QuizKind } from "@/lib/domain/quiz";
import { loadLessonMembers } from "@/lib/learning/lessons";
import { loadQuizData, type QuizData } from "@/lib/learning/quiz";
import { parseLessonId } from "@/lib/lessons";
import { readRecords, recordKey } from "@/lib/games/records";
import { formatTime, MIN_FOR_MATCH, MIN_FOR_REFLEX, pickSource, type GameLevel } from "@/lib/games/words";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { ChipGroup } from "@/ui/ChipGroup";
import { ExitLink } from "@/ui/ExitLink";
import { LessonHero } from "@/ui/LessonHero";
import { Notice } from "@/ui/Notice";
import { MatchGame } from "./match-game";
import { ReflexGame } from "./reflex-game";
import "./games.css";

type Game = "match" | "reflex";
type Phase = { kind: "loading" } | { kind: "offline" } | { kind: "menu" } | { kind: "play"; game: Game; round: number };

const LEVELS = [
  { value: "N5", label: "N5" },
  { value: "N4", label: "N4" },
] as const;
const KINDS = [
  { value: "vocab", label: "Từ vựng" },
  { value: "kanji", label: "Kanji" },
] as const;

const GAMES: { id: Game; title: string; glyph: string; hint: string; need: number }[] = [
  { id: "match", title: "Ghép thẻ", glyph: "合", hint: "Ghép 6 cặp chữ Nhật với nghĩa, càng nhanh càng tốt.", need: MIN_FOR_MATCH },
  { id: "reflex", title: "Phản xạ", glyph: "速", hint: "60 giây, mỗi lượt chọn đúng nghĩa trong 4 đáp án. Có thể tạm dừng bất cứ lúc nào.", need: MIN_FOR_REFLEX },
];

export function GamesHome({ lessonId = null }: { lessonId?: string | null }) {
  const lesson = useMemo(() => parseLessonId(lessonId), [lessonId]);
  const userId = useCurrentUserId();
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [level, setLevel] = useState<GameLevel>(lesson?.level ?? "N5");
  const [kind, setKind] = useState<QuizKind>("vocab");
  const [data, setData] = useState<QuizData | null>(null);
  // Id thẻ của bài đang lọc; null khi không lọc hoặc bài không tồn tại.
  const [members, setMembers] = useState<Set<string> | null>(null);
  const [lessonMissing, setLessonMissing] = useState(false);

  const load = useCallback(async () => {
    setPhase({ kind: "loading" });
    if (!navigator.onLine) return setPhase({ kind: "offline" });
    const [r, m] = await Promise.all([loadQuizData(), lesson ? loadLessonMembers(lesson.level, lesson.number) : null]);
    if (!r.ok || (m && !m.ok)) return setPhase({ kind: "offline" });
    setMembers(m?.ok ? m.ids : null);
    setLessonMissing(Boolean(m?.ok && m.ids === null));
    setData(r.data);
    setPhase({ kind: "menu" });
  }, [lesson]);

  useEffect(() => {
    // Tải dữ liệu khi vào trang.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    if (phase.kind !== "offline") return;
    const retry = () => void load();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [phase.kind, load]);

  const sources = useMemo(() => {
    return {
      match: data ? pickSource(data, level, kind, MIN_FOR_MATCH, members ?? undefined) : null,
      reflex: data ? pickSource(data, level, kind, MIN_FOR_REFLEX, members ?? undefined) : null,
    };
  }, [data, level, kind, members]);

  // Lọc theo bài: kỷ lục riêng cho bài; toàn cấp giữ khóa cũ.
  const recordId = recordKey(level, kind, members && lesson ? lessonId : null);
  const badLesson = Boolean(lessonId) && !lesson;
  const shell = "mx-auto w-full max-w-[760px] px-4 pt-4 pb-10 lg:px-8 lg:pt-10";

  if (phase.kind === "loading") {
    return (
      <main id="noi-dung" tabIndex={-1} className={shell} aria-busy="true">
        <h1 className="sr-only">Luyện từ</h1>
        <p role="status" className="py-24 text-center text-base text-ink-2">
          Đang chuẩn bị từ…
        </p>
      </main>
    );
  }

  if (phase.kind === "offline") {
    return (
      <main id="noi-dung" tabIndex={-1} className={shell}>
        <h1 className="sr-only">Luyện từ</h1>
        <div className="px-4 py-20 text-center">
          <p role="alert" className="text-[24px] leading-snug font-bold">
            Luyện từ cần kết nối mạng.
          </p>
          <p className="mt-2 text-base text-ink-2">Có mạng lại, trang sẽ tự mở. Bạn cũng có thể thử lại ngay.</p>
          <Button variant="lift" size="lg" className="mt-6" onClick={() => void load()}>
            Thử lại
          </Button>
          <p className="mt-4">
            <Link href="/hoc" className="inline-flex min-h-11 items-center text-base underline underline-offset-4">
              Về trang Học
            </Link>
          </p>
        </div>
      </main>
    );
  }

  if (phase.kind === "play") {
    const src = phase.game === "match" ? sources.match : sources.reflex;
    const g = GAMES.find((x) => x.id === phase.game)!;
    const exit = () => setPhase({ kind: "menu" });
    const again = () => setPhase({ kind: "play", game: phase.game, round: phase.round + 1 });
    return (
      <main id="noi-dung" tabIndex={-1} className={shell}>
        <header className="flex items-center gap-3">
          <button type="button" onClick={exit} className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full px-2 text-base font-medium">
            <span aria-hidden="true">←</span>
            <span>Thoát</span>
          </button>
          <h1 className="text-[24px] leading-[1.2] font-extrabold">
            {g.title} · <span className="whitespace-nowrap">{level} {kind === "vocab" ? "Từ vựng" : "Kanji"}</span>
          </h1>
        </header>
        <div className="mt-4">
          {src && phase.game === "match" ? (
            <MatchGame key={phase.round} cards={src.cards} recordId={recordId} userId={userId} onAgain={again} onExit={exit} />
          ) : src ? (
            <ReflexGame key={phase.round} source={src} recordId={recordId} userId={userId} onAgain={again} onExit={exit} />
          ) : null}
        </div>
      </main>
    );
  }

  const records = readRecords(userId);
  const fallback = sources.match?.fallback || sources.reflex?.fallback;
  return (
    <main id="noi-dung" tabIndex={-1} className={shell}>
      <header>
        <ExitLink href="/hoc" />
      </header>
      <div className="mt-2 flex flex-col gap-5">
        <LessonHero skill="luyen-tu" size="list" title="Luyện từ" subtitle="Chơi với từ của bạn: ghép thẻ và đua phản xạ." />
        <Card tone="slab" className="flex flex-wrap gap-x-8 gap-y-4">
          {members ? null : <ChipGroup legend="Cấp độ" name="game-level" value={level} options={[...LEVELS]} onChange={setLevel} />}
          <ChipGroup legend="Loại" name="game-kind" value={kind} options={[...KINDS]} onChange={setKind} />
        </Card>
        {members && lesson ? (
          <Notice tone="info" role="status">
            <span data-testid="lesson-filter">
              Đang luyện: {lesson.level} · Bài {lesson.number}.{" "}
              <Link href="/luyen-tu" className="font-bold underline underline-offset-4">
                Bỏ lọc
              </Link>
            </span>
          </Notice>
        ) : null}
        {lessonMissing || badLesson ? <Notice tone="warn">Không có bài này, đang dùng toàn bộ từ vựng.</Notice> : null}
        {fallback ? <Notice tone="info">Bạn chưa học đủ từ, dùng từ trong giáo trình.</Notice> : null}
        <ul className="grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2">
          {GAMES.map((g) => {
            const src = g.id === "match" ? sources.match : sources.reflex;
            const best = g.id === "match" ? records.match[recordId] : records.reflex[recordId];
            return (
              <li key={g.id} className="flex">
                <Card tone="slab" className="flex w-full flex-col gap-3" data-game={g.id}>
                  <span aria-hidden="true" lang="ja" className="font-jp flex size-14 items-center justify-center rounded-2xl bg-marker text-[32px] leading-none font-bold text-ink">
                    {g.glyph}
                  </span>
                  <h2 className="text-[24px] leading-[1.2] font-extrabold">{g.title}</h2>
                  <p className="text-base leading-snug">{g.hint}</p>
                  <p className="text-base text-ink-2 tabular-nums">
                    {best === undefined ? "Chưa có kỷ lục" : g.id === "match" ? `Kỷ lục: ${formatTime(best)}` : `Kỷ lục: ${best} điểm`}
                  </p>
                  <div className="mt-auto">
                    {src ? (
                      <Button variant="lift" size="lg" className="w-full" onClick={() => setPhase({ kind: "play", game: g.id, round: 0 })}>
                        Chơi {g.title}
                      </Button>
                    ) : (
                      <p data-testid="game-locked" className="text-base text-ink-2">
                        {members ? `Bài này chưa có đủ ${g.need} ${kind === "vocab" ? "từ" : "chữ kanji"} để chơi.` : `Chưa có đủ ${g.need} ${kind === "vocab" ? "từ" : "chữ kanji"} cấp ${level}.`}
                      </p>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
