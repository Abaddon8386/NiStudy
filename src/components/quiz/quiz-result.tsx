import { useState } from "react";
import type { QuizScore } from "@/lib/domain/quiz";
import { Cloze } from "@/components/grammar/cloze";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Notice } from "@/ui/Notice";
import { Seal } from "@/ui/Seal";
import { CountUp } from "@/ui/motion/CountUp";
import { Reveal } from "@/ui/motion/Reveal";
import { Hanko } from "@/components/celebrate/Hanko";
import { NightSky } from "@/components/celebrate/NightSky";
import { isCelebrationScore } from "@/components/celebrate/geometry";
import "@/components/review/review-v3.css";

/** Số câu sai hiện sẵn; còn lại gập sau nút "Xem thêm". */
const WRONG_SHOWN = 5;

export type SaveState = "saving" | "saved" | "failed";

/** Kết quả trắc nghiệm (S-11): điểm lớn trong khối seal (ăn mừng nhẹ khi đúng hết), XP, câu sai kèm đáp án đúng. */
export function QuizResult({
  score,
  save,
  onRetry,
  onAgain,
  mistakeCount = 0,
}: {
  score: QuizScore;
  save: SaveState;
  onRetry: () => void;
  onAgain: () => void;
  /** Số câu sai đang chờ ôn lại (trắc nghiệm, ngữ pháp, thi thử). */
  mistakeCount?: number;
}) {
  const [showAll, setShowAll] = useState(false);
  const hidden = showAll ? 0 : Math.max(0, score.wrong.length - WRONG_SHOWN);
  const shownWrong = hidden > 0 ? score.wrong.slice(0, WRONG_SHOWN) : score.wrong;
  const perfect = score.total > 0 && score.correct === score.total;
  const great = isCelebrationScore(score.correct, score.total);
  const body = (
    <>
      <h1 className="text-[32px] leading-[1.15] font-extrabold">Xong bài</h1>
      <p className="mt-3 text-[88px] leading-none font-extrabold tabular-nums" data-testid="quiz-score">
        <CountUp value={score.correct} />/{score.total}
      </p>
      <p className="mt-2 text-[18px]">câu đúng</p>
      <p className="mt-4 inline-block rounded-full border-2 border-ink bg-marker px-4 py-1 text-[20px] font-bold text-ink" data-testid="quiz-xp">
        +{score.correct} XP
      </p>
    </>
  );
  return (
    <div className="rv-stage min-h-dvh w-full">
      <main id="noi-dung" tabIndex={-1} className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-4 py-8 lg:max-w-[640px] lg:px-0">
      {great ? (
        // Từ 8/10: trời đêm có pháo hoa (chạy một lần, có nút bỏ qua). Đúng hết thêm dấu 満.
        <NightSky fireworks shadow="var(--seal)">
          {perfect ? <Seal char="満" size={72} rotate={-8} stamp className="absolute right-6 bottom-16 lg:right-10" /> : null}
          {body}
        </NightSky>
      ) : (
        // Dưới 8: không phạt, chỉ một dấu がんばれ ("cố lên") nhẹ nhàng.
        <section className="slab relative overflow-hidden rounded-[32px] bg-paper p-6 text-ink [--slab-shadow:var(--seal)] lg:p-8">
          <Hanko text="がんばれ" stamp className="absolute top-5 right-5 lg:top-7 lg:right-8" />
          {body}
          <p className="mt-4 max-w-[30ch] text-base">Cố lên. Xem lại vài câu bên dưới rồi làm bài khác nhé.</p>
        </section>
      )}

      <div data-testid="save-status" role="status" className="mt-4 empty:mt-0">
        {save === "saving" ? <Notice tone="info">Đang lưu kết quả…</Notice> : null}
        {save === "failed" ? (
          <Notice tone="error">
            <span className="flex flex-wrap items-center gap-3">
              <span className="font-bold">Chưa lưu được.</span>
              <Button variant="secondary" onClick={onRetry}>
                Thử lại
              </Button>
            </span>
          </Notice>
        ) : null}
      </div>

      {score.wrong.length > 0 ? (
        <section aria-labelledby="wrong-h" className="mt-5">
          <h2 id="wrong-h" className="text-[24px] font-bold">
            Câu cần xem lại
          </h2>
          <ul className="mt-3 flex list-none flex-col gap-3 p-0" data-testid="wrong-list">
            {shownWrong.map(({ question: q, chosen }, i) => (
              <Reveal as="li" index={i} key={q.cardId}>
                <Card tone="sand">
                  <p lang={q.promptIsJapanese ? "ja" : undefined} className="text-[24px] leading-snug font-bold">
                    {q.cloze ? <Cloze prompt={q.prompt} fill={q.cloze.word} fillMarkup={q.cloze.slotMarkup} /> : q.prompt}
                    {q.promptReading && q.promptReading !== q.prompt ? (
                      <span className="ml-3 text-base font-medium text-ink-2">{q.promptReading}</span>
                    ) : null}
                  </p>
                  <p className="mt-2 text-base">
                    <span aria-hidden="true" className="mr-1 font-bold text-good">
                      ✓
                    </span>
                    Đáp án đúng:{" "}
                    <strong lang={q.optionsAreJapanese ? "ja" : undefined}>{q.options[q.correctIndex]}</strong>
                  </p>
                  <p className="text-base text-ink-2">
                    <span aria-hidden="true" className="mr-1 font-bold text-bad">
                      ✕
                    </span>
                    Bạn chọn:{" "}
                    <span lang={q.optionsAreJapanese && chosen !== null ? "ja" : undefined}>
                      {chosen === null ? "chưa chọn" : q.options[chosen]}
                    </span>
                  </p>
                </Card>
              </Reveal>
            ))}
          </ul>
          {hidden > 0 ? (
            <Button variant="secondary" size="md" className="mt-3 w-full" data-testid="wrong-more" onClick={() => setShowAll(true)}>
              Xem thêm {hidden} câu
            </Button>
          ) : null}
        </section>
      ) : (
        <p className="mt-5 text-[20px] leading-snug">Bạn trả lời đúng cả {score.total} câu.</p>
      )}

      <div className="mt-8 flex flex-col gap-3">
        <Button href="/" variant="lift" size="lg">
          Về trang chính
        </Button>
        <Button variant="secondary" size="lg" onClick={onAgain}>
          Làm bài khác
        </Button>
        {mistakeCount > 0 ? (
          <Button href="/on-loi-sai" variant="secondary" size="lg" data-testid="mistakes-review-link">
            Ôn lại câu sai
          </Button>
        ) : null}
      </div>
      </main>
    </div>
  );
}
