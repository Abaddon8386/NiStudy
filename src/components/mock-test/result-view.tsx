"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useCurrentUserId } from "@/components/auth/current-user";
import { useMistakeCount } from "@/components/mistakes/use-mistake-count";
import { FURIGANA_KEY, readFlag, writeFlag } from "@/components/reading/flags";
import {
  practiceLabel,
  scoreMockTest,
  type Answers,
  type MockQuestion,
  type MockSection,
  type MockTest,
  type QuestionOutcome,
  type SectionId,
} from "@/lib/mock-test";
import type { ReadingPassage } from "@/lib/learning/reading";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Notice } from "@/ui/Notice";
import { Ruby } from "@/ui/Ruby";
import { ToggleChip } from "@/ui/ToggleChip";
import { toneClass } from "@/ui/skills";
import { Stem } from "./question-card";
import { SECTION_STUDY, sectionSkill } from "./section-meta";
import { resultStamp } from "./stamp";
import "./mock-test.css";

const OUTCOME_LABEL: Record<QuestionOutcome, string> = {
  correct: "✓ Đúng",
  wrong: "✕ Sai",
  blank: "– Chưa làm",
};
const OUTCOME_CLASS: Record<QuestionOutcome, string> = {
  correct: "text-good",
  wrong: "text-bad",
  blank: "text-ink-2",
};

function PassageText({ passage, section, showRuby }: { passage: ReadingPassage; section: MockSection["id"]; showRuby: boolean }) {
  const speakerName = (id: string | undefined) => passage.speakers.find((s) => s.id === id)?.name ?? "";
  return (
    <div className="flex flex-col gap-2">
      {passage.paragraphs.flat().map((s, i) => (
        <p key={i} className="text-[20px] leading-[2.1] [overflow-wrap:anywhere]">
          {section === "listening" && s.speaker ? (
            <span lang="ja" className="font-jp mr-2 text-[14px] font-bold text-ink-2">
              {speakerName(s.speaker)}
            </span>
          ) : null}
          <Ruby text={s.ruby || s.ja} hide={!showRuby} />
          <span className="block text-base text-ink-2">{s.vi}</span>
        </p>
      ))}
    </div>
  );
}

function ReviewQuestion({
  q,
  number,
  chosen,
  outcome,
  showRuby,
}: {
  q: MockQuestion;
  number: number;
  chosen: number | undefined;
  outcome: QuestionOutcome;
  showRuby: boolean;
}) {
  return (
    <li data-testid="review-question" data-outcome={outcome}>
      <Card tone="sand" className="flex flex-col gap-2 lg:p-5">
        <p className="text-[14px] font-bold text-ink-2">
          Câu {number}.{" "}
          <span className={OUTCOME_CLASS[outcome]}>
            {OUTCOME_LABEL[outcome]}
          </span>
        </p>
        <div>
          <Stem q={q} showRuby={showRuby} reveal />
        </div>
        <ul className="m-0 mt-1 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2">
          {q.options.map((o, i) => {
            const isRight = i === q.correct;
            const isChosen = chosen === i;
            const tag = isRight ? (isChosen ? "✓ Bạn chọn, đáp án đúng" : "✓ Đáp án đúng") : isChosen ? "✕ Bạn đã chọn" : null;
            return (
              <li
                key={i}
                className={`flex min-h-12 flex-col justify-center rounded-[20px] border-2 px-4 py-2 ${
                  isRight ? "border-good bg-paper" : isChosen ? "border-bad bg-paper" : "border-hair bg-paper"
                }`}
              >
                <span
                  lang={q.optionsLang}
                  className={q.optionsLang === "ja" ? "font-jp text-[20px] leading-[1.4] font-medium" : "text-[18px] leading-[1.3] font-medium"}
                >
                  {o}
                </span>
                {tag ? <span className={`text-[14px] leading-[1.3] font-bold ${isRight ? "text-good" : "text-bad"}`}>{tag}</span> : null}
              </li>
            );
          })}
        </ul>
        {chosen === undefined ? <p className="text-[14px] font-medium text-ink-2">Bạn chưa chọn đáp án cho câu này.</p> : null}
        {q.explain ? <p className="text-base">{q.explain}</p> : null}
        {q.translation ? <p className="text-base text-ink-2">Nghĩa: {q.translation}</p> : null}
      </Card>
    </li>
  );
}

/** Kết quả: điểm từng phần, phần cần ôn thêm, xem lại từng câu. Không quy đổi thang điểm JLPT. */
export function ResultView({
  test,
  answers,
  timedOut,
  onNew,
  onBack,
  onPractice,
}: {
  test: MockTest;
  answers: Answers;
  timedOut: boolean;
  onNew: () => void;
  onBack: () => void;
  /** Dựng bài luyện cho một phần; false nếu không dựng được. */
  onPractice: (section: SectionId) => Promise<boolean>;
}) {
  const userId = useCurrentUserId();
  const mistakeCount = useMistakeCount(userId);
  const [practiceFailed, setPracticeFailed] = useState(false);
  const [practicing, setPracticing] = useState(false);
  const score = useMemo(() => scoreMockTest(test, answers), [test, answers]);
  const [showRuby, setShowRuby] = useState(() => readFlag(FURIGANA_KEY, true));
  const headRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, []);

  const stamp = resultStamp(score.pct);
  const weakest = score.weakest ? score.sections.find((s) => s.id === score.weakest) : null;
  let counter = 0;

  return (
    <main id="noi-dung" tabIndex={-1} className="mx-auto flex w-full max-w-[760px] flex-col gap-6 px-4 pt-4 pb-10 lg:px-0 lg:pt-10">
      <div className="mt-ticket-wrap">
        <div className="mt-ticket relative overflow-hidden rounded-[24px] bg-paper [--stub:96px]">
          <div className="flex min-h-[136px] flex-col gap-2 p-5 pr-[112px] lg:min-h-[168px] lg:p-7 lg:pr-[168px]">
            <p className="text-[14px] font-bold tracking-wide text-ink-2">PHIẾU ĐIỂM · THI THỬ {test.level}</p>
            <h1 ref={headRef} tabIndex={-1} className="text-[24px] leading-[1.2] font-extrabold outline-none lg:text-[40px]" data-testid="mock-total">
          Đúng {score.correct}/{score.total} câu ({score.pct}%)
            </h1>
          </div>
          <div data-testid="mock-stamp" data-pass={stamp.pass ? "" : undefined} className="absolute top-5 right-4 lg:top-6 lg:right-7">
            <span
              aria-hidden="true"
              data-glyph={stamp.glyph}
              className={`mt-stamp font-kanji grid size-[88px] place-items-center rounded-[14px] border-4 text-center leading-[1.05] font-semibold after:content-[attr(data-glyph)] lg:size-[120px] ${
                stamp.pass ? "border-seal text-[34px] text-seal lg:text-[46px]" : "border-ink-2 px-1 text-[17px] whitespace-nowrap text-ink-2 lg:text-[26px]"
              }`}
            />
          </div>
          <div className="mt-perf mx-6" aria-hidden="true" />
          <div className="mt-stub flex flex-col justify-center gap-1 px-5 py-3 lg:px-7">
            <p className={`text-base font-bold ${stamp.pass ? "text-seal" : ""}`}>{stamp.label}</p>
            <p className="text-base text-ink-2">Điểm chỉ để tự đánh giá, không phải thang điểm JLPT và không phải đề chính thức.</p>
          </div>
        </div>
      </div>

      {timedOut ? <Notice tone="warn">Đã hết 40 phút, bài được tự động nộp.</Notice> : null}
      {score.total - score.answered > 0 ? (
        <Notice tone="info">Có {score.total - score.answered} câu chưa làm, tính là sai.</Notice>
      ) : null}

      <section aria-labelledby="mock-by-section">
        <h2 id="mock-by-section" className="border-t-2 border-ink pt-4 text-[20px] leading-[1.25] font-bold">
          Điểm từng phần
        </h2>
        <ul className="m-0 mt-3 flex list-none flex-col gap-3 p-0">
          {score.sections.map((s) => {
            const sk = sectionSkill(s.id);
            return (
              <li key={s.id} data-testid="section-score" className="flex items-center gap-3 rounded-[22px] bg-sand p-4 lg:bg-paper">
                <span
                  aria-hidden="true"
                  lang="ja"
                  className={`font-kanji flex size-11 shrink-0 items-center justify-center rounded-[14px] text-[28px] leading-none ${toneClass[sk.tone]}`}
                >
                  {sk.glyph}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold">{s.title}</p>
                  <p className="text-base">
                    {s.total > 0 ? `${s.correct}/${s.total} câu đúng (${s.pct}%)` : "Chưa có câu nào ở phần này"}
                  </p>
                  <div aria-hidden="true" className="mt-2 h-3 w-full overflow-hidden rounded-full bg-hair">
                    <div className="h-full rounded-full bg-teal" style={{ width: `${s.pct}%` }} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="mock-advice">
        <h2 id="mock-advice" className="border-t-2 border-ink pt-4 text-[20px] leading-[1.25] font-bold">
          Nên ôn thêm
        </h2>
        {weakest ? (
          <div className="mt-3 flex flex-col items-start gap-3" data-testid="mock-advice">
            <p className="text-base">
              Phần <strong>{weakest.title}</strong> đang thấp nhất ({weakest.correct}/{weakest.total} câu, {weakest.pct}%).
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="lift"
                data-testid="mock-practice"
                loading={practicing}
                onClick={() => {
                  setPracticing(true);
                  setPracticeFailed(false);
                  void onPractice(weakest.id).then((ok) => {
                    if (!ok) {
                      setPracticeFailed(true);
                      setPracticing(false);
                    }
                  });
                }}
              >
                {practiceLabel(weakest.id)}
              </Button>
              <Button href={SECTION_STUDY[weakest.id].href} variant="secondary">
                {SECTION_STUDY[weakest.id].label}
                <span aria-hidden="true">→</span>
              </Button>
            </div>
            {practiceFailed ? <Notice tone="error">Chưa dựng được bài luyện, cần kết nối mạng. Thử lại sau nhé.</Notice> : null}
          </div>
        ) : (
          <p className="mt-3 text-base" data-testid="mock-advice">
            Bạn đúng hết các câu của đề này. Thử một đề mới để luyện thêm.
          </p>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={onNew}>
          Làm đề mới
        </Button>
        {mistakeCount > 0 ? (
          <Button href="/on-loi-sai" variant="secondary" data-testid="mistakes-review-link">
            Ôn lại câu sai
          </Button>
        ) : null}
        <Button variant="ghost" onClick={onBack}>
          Về màn bắt đầu
        </Button>
      </div>

      <section aria-labelledby="mock-review" className="mt-2">
        <h2 id="mock-review" className="border-t-2 border-ink pt-4 text-[20px] leading-[1.25] font-bold">
          Xem lại từng câu
        </h2>
        <div className="mt-3">
          <ToggleChip
            label="Furigana"
            pressed={showRuby}
            onToggle={() => {
              writeFlag(FURIGANA_KEY, !showRuby);
              setShowRuby(!showRuby);
            }}
          />
        </div>
        {test.sections.map((s) => {
          if (s.questions.length === 0) return null;
          const groups: { passage: ReadingPassage | undefined; qs: MockQuestion[] }[] = [];
          for (const q of s.questions) {
            const last = groups[groups.length - 1];
            if (last && last.passage?.id === q.groupId && q.groupId) last.qs.push(q);
            else groups.push({ passage: s.passages.find((p) => p.id === q.groupId), qs: [q] });
          }
          return (
            <div key={s.id} className="mt-6">
              <h3 className="text-[20px] leading-[1.25] font-bold">{s.title}</h3>
              <div className="mt-3 flex flex-col gap-5">
                {groups.map((g, gi) => (
                  <div key={gi} className="flex flex-col gap-3">
                    {g.passage ? (
                      <details className="rounded-[22px] border-2 border-ink bg-paper px-4 py-1">
                        <summary className="min-h-11 cursor-pointer py-2 text-base font-bold">
                          {s.id === "listening" ? "Lời thoại" : "Đoạn văn"}: {s.passages.indexOf(g.passage) + 1}
                        </summary>
                        <div className="pb-3">
                          <PassageText passage={g.passage} section={s.id} showRuby={showRuby} />
                        </div>
                      </details>
                    ) : null}
                    <ol className="m-0 flex list-none flex-col gap-3 p-0">
                      {g.qs.map((q) => {
                        counter++;
                        return (
                          <ReviewQuestion
                            key={q.id}
                            q={q}
                            number={counter}
                            chosen={answers[q.id]}
                            outcome={score.outcomes[q.id]}
                            showRuby={showRuby}
                          />
                        );
                      })}
                    </ol>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </section>
    </main>
  );
}
