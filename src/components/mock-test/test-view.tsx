"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { FURIGANA_KEY, readFlag, writeFlag } from "@/components/reading/flags";
import {
  LISTEN_MAX_PLAYS,
  browserStorage,
  formatClock,
  remainingMs,
  saveProgress,
  scoreMockTest,
  type Answers,
  type MockProgress,
  type MockTest,
} from "@/lib/mock-test";
import { Button } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { Ruby } from "@/ui/Ruby";
import { ToggleChip } from "@/ui/ToggleChip";
import { toneClass } from "@/ui/skills";
import { ListeningPlayer } from "./listening-player";
import { QuestionCard } from "./question-card";
import { SECTION_SHORT, sectionSkill } from "./section-meta";

const FIVE_MIN = 5 * 60 * 1000;
const ONE_MIN = 60 * 1000;

export interface FinishPayload {
  answers: Answers;
  plays: Record<string, number>;
  timedOut: boolean;
}

/** Màn đang làm bài: một phần mỗi màn, đồng hồ đếm ngược, không hiện đúng/sai. */
export function TestView({
  test,
  initial,
  userId,
  onFinish,
}: {
  test: MockTest;
  initial: MockProgress;
  userId: string;
  onFinish: (p: FinishPayload) => void;
}) {
  const [answers, setAnswers] = useState<Answers>(initial.answers);
  const [plays, setPlays] = useState<Record<string, number>>(initial.plays);
  const [sectionIdx, setSectionIdx] = useState(Math.min(initial.section, test.sections.length - 1));
  const [now, setNow] = useState(() => Date.now());
  const [confirm, setConfirm] = useState(false);
  const [showRuby, setShowRuby] = useState(() => readFlag(FURIGANA_KEY, true));
  const [announce, setAnnounce] = useState("");
  const finished = useRef(false);
  const said = useRef({ five: false, one: false });
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const remaining = remainingMs(initial.startedAt, now);
  const section = test.sections[sectionIdx];
  const score = useMemo(() => scoreMockTest(test, answers), [test, answers]);
  const unanswered = score.total - score.answered;

  // Số thứ tự câu liên tục qua các phần.
  const offsets = useMemo(
    () => test.sections.map((_, i) => test.sections.slice(0, i).reduce((n, s) => n + s.questions.length, 0)),
    [test],
  );

  function finish(timedOut: boolean) {
    if (finished.current) return;
    finished.current = true;
    onFinish({ answers, plays, timedOut });
  }

  // Đồng hồ: cập nhật mỗi giây và khi quay lại tab.
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  // Hết giờ thì tự nộp.
  useEffect(() => {
    if (remaining <= 0) {
      if (finished.current) return;
      finished.current = true;
      setConfirm(false);
      onFinish({ answers, plays, timedOut: true });
    }
    // Chỉ phản ứng khi hết giờ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining <= 0]);

  // Thông báo cho trình đọc màn hình ở mốc 5 phút và 1 phút (không đọc mỗi giây).
  useEffect(() => {
    if (remaining > 0 && remaining <= ONE_MIN && !said.current.one) {
      said.current.one = true;
      said.current.five = true;
      setAnnounce("Còn 1 phút.");
    } else if (remaining > ONE_MIN && remaining <= FIVE_MIN && !said.current.five) {
      said.current.five = true;
      setAnnounce("Còn 5 phút.");
    }
  }, [remaining]);

  // Lưu tiến độ mỗi lần đổi để tải lại trang không mất bài.
  useEffect(() => {
    saveProgress(browserStorage(), userId, { ...initial, answers, plays, section: sectionIdx });
  }, [initial, userId, answers, plays, sectionIdx]);

  // Chế độ tập trung: ẩn thanh đáy trong lúc làm bài (CSS ở globals.css).
  useEffect(() => {
    document.body.setAttribute("data-focus-mode", "");
    return () => document.body.removeAttribute("data-focus-mode");
  }, []);

  // Cảnh báo khi rời trang giữa chừng.
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (finished.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, []);

  // Đổi phần thì đưa focus tới tiêu đề phần mới.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [sectionIdx]);

  const pick = (id: string, i: number) => setAnswers((a) => ({ ...a, [id]: i }));
  const total = test.sections.length;
  const low = remaining <= FIVE_MIN;

  const bySection = (id: string) => score.sections.find((s) => s.id === id)!;
  const doneInSection = (idx: number) => {
    const s = bySection(test.sections[idx].id);
    return `${s.answered}/${s.total}`;
  };

  // Nhóm câu hỏi theo bài (đọc/nghe) để đặt bài ngay trên câu của nó.
  const groups: { passageId: string | null; qs: typeof section.questions }[] = [];
  for (const q of section.questions) {
    const last = groups[groups.length - 1];
    if (last && last.passageId === q.groupId) last.qs.push(q);
    else groups.push({ passageId: q.groupId, qs: [q] });
  }

  const skill = sectionSkill(section.id);

  return (
    <main id="noi-dung" tabIndex={-1} className="mx-auto flex w-full max-w-[760px] flex-col px-4 pb-10 lg:px-0">
      <header className="sticky top-0 z-10 -mx-4 bg-ground px-4 pt-3 pb-3 shadow-[0_2px_0_0_var(--color-ink)] lg:mx-0 lg:px-0">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-1">
            <Link href="/trac-nghiem" className="inline-flex min-h-11 items-center rounded-full px-2 text-base font-medium underline underline-offset-4">
              Thoát
            </Link>
            <p className="text-base font-bold">Thi thử {test.level}</p>
          </div>
          <p
            role="timer"
            aria-label="Thời gian còn lại"
            data-testid="mock-clock"
            className={`rounded-full px-4 py-1.5 text-[22px] leading-[1.3] font-extrabold tabular-nums ${low ? "bg-bad text-white" : "bg-ink text-paper"}`}
          >
            {formatClock(remaining)}
          </p>
        </div>
        <p role="status" className="sr-only">
          {announce}
        </p>
        <nav aria-label="Các phần thi" className="mt-3">
          <ol className="m-0 grid list-none grid-cols-4 gap-2 p-0">
            {test.sections.map((s, i) => {
              const active = i === sectionIdx;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-current={active ? "step" : undefined}
                    onClick={() => setSectionIdx(i)}
                    className={`press flex min-h-11 w-full flex-col items-center justify-center rounded-[14px] border-2 border-ink px-1 py-1 ${
                      active ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-sand"
                    }`}
                  >
                    <span className="text-[14px] leading-[1.2] font-bold">
                      <span className="sr-only">Phần {i + 1}: </span>
                      {SECTION_SHORT[s.id]}
                    </span>
                    <span className="text-[14px] leading-[1.2]">
                      <span className="sr-only">, đã làm </span>
                      {doneInSection(i)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </header>

      <section aria-labelledby="mock-section-title" className="mt-5">
        <div className={`flex items-center gap-3 rounded-[22px] px-4 py-3 ${toneClass[skill.tone]}`}>
          <span
            aria-hidden="true"
            lang="ja"
            className="font-kanji flex size-11 shrink-0 items-center justify-center rounded-[14px] text-[28px] leading-none ring-2 ring-white/40"
          >
            {skill.glyph}
          </span>
          <div className="min-w-0">
            <h1
              id="mock-section-title"
              ref={headingRef}
              tabIndex={-1}
              className="text-[24px] leading-[1.2] font-extrabold outline-none"
            >
              Phần {sectionIdx + 1}/{total}: {section.title}
            </h1>
            <p className="text-base">
              {section.questions.length} câu
              {section.passages.length > 0 ? ` · ${section.passages.length} bài` : ""}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <ToggleChip
            label="Furigana"
            pressed={showRuby}
            onToggle={() => {
              writeFlag(FURIGANA_KEY, !showRuby);
              setShowRuby(!showRuby);
            }}
          />
          <p className="text-base text-ink-2">Chọn đáp án; đúng/sai chỉ hiện sau khi nộp bài.</p>
        </div>

        {section.questions.length === 0 ? (
          <p className="mt-6 rounded-[22px] bg-sand p-4 text-base lg:bg-paper">
            Phần này chưa có nội dung cho cấp {test.level}, nên không có câu nào.
          </p>
        ) : null}

        <div className="mt-5 flex flex-col gap-8">
          {groups.map((g, gi) => {
            const passage = g.passageId ? section.passages.find((p) => p.id === g.passageId) : undefined;
            const pIndex = passage ? section.passages.indexOf(passage) + 1 : 0;
            return (
              <div key={`${g.passageId ?? "q"}-${gi}`} className="flex flex-col gap-4">
                {passage && section.id === "reading" ? (
                  <article aria-label={`Bài đọc ${pIndex}`} className="rounded-[22px] border-2 border-ink bg-paper p-4 lg:p-5">
                    <h2 className="text-[20px] leading-[1.25] font-bold">Bài đọc {pIndex}</h2>
                    <div className="mt-2 flex flex-col gap-3">
                      {passage.paragraphs.map((para, pi) => (
                        <p key={pi} className="text-[22px] leading-[2.1] [overflow-wrap:anywhere]">
                          {para.map((s, si) => (
                            <Ruby key={si} text={s.ruby || s.ja} hide={!showRuby} />
                          ))}
                        </p>
                      ))}
                    </div>
                  </article>
                ) : null}
                {passage && section.id === "listening" ? (
                  <ListeningPlayer
                    passage={passage}
                    index={pIndex}
                    used={Math.min(plays[passage.id] ?? 0, LISTEN_MAX_PLAYS)}
                    onPlay={() => setPlays((p) => ({ ...p, [passage.id]: (p[passage.id] ?? 0) + 1 }))}
                  />
                ) : null}
                {g.qs.map((q) => (
                  <QuestionCard
                    key={q.id}
                    q={q}
                    number={offsets[sectionIdx] + section.questions.indexOf(q) + 1}
                    value={answers[q.id]}
                    onPick={(i) => pick(q.id, i)}
                    showRuby={showRuby}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" disabled={sectionIdx === 0} onClick={() => setSectionIdx(sectionIdx - 1)}>
          <span aria-hidden="true">←</span>
          Phần trước
        </Button>
        {sectionIdx < total - 1 ? (
          <Button variant="secondary" onClick={() => setSectionIdx(sectionIdx + 1)}>
            Phần sau
            <span aria-hidden="true">→</span>
          </Button>
        ) : null}
        <Button size="lg" onClick={() => setConfirm(true)}>
          Nộp bài
        </Button>
      </div>

      <Dialog open={confirm} onClose={() => setConfirm(false)} title="Nộp bài?">
        <p className="text-base" data-testid="confirm-text">
          {unanswered > 0
            ? `Bạn còn ${unanswered} câu chưa làm. Câu để trống tính là sai.`
            : "Bạn đã trả lời hết các câu."}{" "}
          Nộp rồi thì không sửa được.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button variant="secondary" autoFocus onClick={() => setConfirm(false)}>
            Làm tiếp
          </Button>
          <Button
            onClick={() => {
              setConfirm(false);
              finish(false);
            }}
          >
            Nộp bài
          </Button>
        </div>
      </Dialog>
    </main>
  );
}
