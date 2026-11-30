import { Art } from "@/components/art/Art";
import type { QuizScore } from "@/lib/domain/quiz";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Notice } from "@/ui/Notice";
import { Seal } from "@/ui/Seal";
import { CountUp } from "@/ui/motion/CountUp";
import { Reveal } from "@/ui/motion/Reveal";
import "@/components/review/celebrate.css";

export type SaveState = "saving" | "saved" | "failed";

/** Kết quả trắc nghiệm (S-11): điểm lớn trong khối seal (ăn mừng nhẹ khi đúng hết), XP, câu sai kèm đáp án đúng. */
export function QuizResult({
  score,
  save,
  onRetry,
  onAgain,
}: {
  score: QuizScore;
  save: SaveState;
  onRetry: () => void;
  onAgain: () => void;
}) {
  const perfect = score.total > 0 && score.correct === score.total;
  return (
    <main
      id="noi-dung"
      tabIndex={-1}
      className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col bg-paper px-4 py-8 lg:max-w-[640px] lg:bg-ground lg:px-0"
    >
      <section className="relative overflow-hidden rounded-[32px] bg-seal p-6 text-paper lg:p-8">
        <div aria-hidden="true" className="celebrate">
          {perfect
            ? [8, 22, 36, 50, 64, 78, 92].map((l, i) => (
                <span key={l} className={`confetti ${i % 2 ? "confetti-marker" : "confetti-paper"}`} style={{ left: `${l}%`, animationDelay: `${i * 40}ms` }} />
              ))
            : null}
        </div>
        <Art scene="trac-nghiem" className="art-fade-b -mx-6 -mt-6 mb-4 h-[112px] lg:-mx-8 lg:-mt-8 lg:h-[150px]" />
        {perfect ? <Seal char="満" size={72} rotate={-8} stamp className="absolute top-4 right-4 !bg-paper !text-seal" /> : null}
        <h1 className="relative text-[32px] leading-[1.15] font-extrabold">Xong bài</h1>
        <p className="relative mt-3 text-[88px] leading-none font-extrabold tabular-nums" data-testid="quiz-score">
          <CountUp value={score.correct} />/{score.total}
        </p>
        <p className="relative mt-2 text-[18px]">câu đúng</p>
        <p className="relative mt-4 inline-block rounded-full bg-marker px-4 py-1 text-[20px] font-bold text-ink" data-testid="quiz-xp">
          +{score.correct} XP
        </p>
      </section>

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
            {score.wrong.map(({ question: q, chosen }, i) => (
              <Reveal as="li" index={i} key={q.cardId}>
                <Card tone="sand">
                  <p lang={q.promptIsJapanese ? "ja" : undefined} className="text-[24px] leading-snug font-bold">
                    {q.prompt}
                    {q.promptReading ? (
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
        </section>
      ) : (
        <p className="mt-5 text-[20px] leading-snug">Bạn trả lời đúng cả {score.total} câu.</p>
      )}

      <div className="mt-8 flex flex-col gap-3">
        <Button href="/" size="lg">
          Về trang chính
        </Button>
        <Button variant="secondary" size="lg" onClick={onAgain}>
          Làm bài khác
        </Button>
      </div>
    </main>
  );
}
