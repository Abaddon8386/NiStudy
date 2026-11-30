"use client";

import { useRef, useState } from "react";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Notice } from "@/ui/Notice";
import { Ruby } from "@/ui/Ruby";
import { SectionTitle } from "@/ui/SectionTitle";
import { readingStudyDate, scoreReading, submitReading, type ReadingQuestion } from "@/lib/learning/reading";

type SaveState = "idle" | "saving" | "saved" | "error";

/** Khối câu hỏi dùng chung cho bài đọc và bài nghe: chấm ngay ở máy, gửi `submit_reading` chạy nền. */
export function Questions({
  passageId,
  questions: qs,
  showRuby,
  showVi,
  onSubmit,
}: {
  passageId: string;
  questions: ReadingQuestion[];
  showRuby: boolean;
  showVi: boolean;
  /** Gọi ngay sau khi chấm (trước khi gửi máy chủ). */
  onSubmit?: () => void;
}) {
  const [picked, setPicked] = useState<(number | null)[]>(() => qs.map(() => null));
  const [submitted, setSubmitted] = useState<number[] | null>(null);
  const [step, setStep] = useState(0);
  const [save, setSave] = useState<SaveState>("idle");
  const [dup, setDup] = useState(false);
  const seq = useRef(0);
  const submittedDay = useRef("");
  const sectionRef = useRef<HTMLElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const allPicked = picked.every((p) => p !== null);
  const score = submitted ? scoreReading(qs, submitted) : null;

  function persist(answers: number[], day: string) {
    const id = ++seq.current;
    setSave("saving");
    submitReading(passageId, day, answers)
      .then((r) => {
        if (id !== seq.current) return;
        setDup(r.status === "duplicate");
        setSave("saved");
      })
      .catch(() => {
        if (id === seq.current) setSave("error");
      });
  }

  function submit() {
    if (!allPicked) return;
    const answers = picked as number[];
    // Chấm ngay ở máy; gửi máy chủ chạy nền.
    // Ngày học tính MỘT lần lúc nộp; thử lại gửi lại đúng ngày này.
    const day = readingStudyDate();
    submittedDay.current = day;
    setSubmitted(answers);
    setDup(false);
    onSubmit?.();
    persist(answers, day);
    // Nút Nộp bài biến mất: đưa focus tới kết quả để bàn phím và trình đọc không bị mất chỗ.
    requestAnimationFrame(() => resultRef.current?.focus());
  }

  function reset() {
    seq.current++;
    setPicked(qs.map(() => null));
    setStep(0);
    setSubmitted(null);
    setSave("idle");
    setDup(false);
    requestAnimationFrame(() => sectionRef.current?.focus());
  }

  const done = submitted !== null;
  const last = qs.length - 1;

  function card(i: number) {
    const q = qs[i];
    const sel = picked[i];
    const right = score?.perQuestion[i] === true;
    return (
      <Card tone="sand" className="flex flex-col gap-3 lg:p-6">
        <p className="text-[14px] font-bold text-ink-2">
          Câu {i + 1}/{qs.length}
        </p>
        <p className="text-[22px] leading-[2.1] [overflow-wrap:anywhere]">
          <Ruby text={q.prompt_ruby || q.prompt_ja} hide={!showRuby} />
        </p>
        {showVi ? <p className="text-base text-ink-2">{q.prompt_vi}</p> : null}
        <div role="group" aria-label={`Đáp án câu ${i + 1}`} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {q.choices.map((c, k) => {
            const isSel = sel === k;
            const isAns = k === q.answer;
            const state = !done
              ? isSel
                ? "bg-marker"
                : "bg-paper hover:bg-hair"
              : isAns
                ? "bg-paper outline-4 outline-good"
                : isSel
                  ? "bg-paper outline-4 outline-bad"
                  : "bg-paper opacity-60";
            return (
              <button
                key={k}
                type="button"
                disabled={done}
                aria-pressed={isSel}
                onClick={() => setPicked((p) => p.map((v, n) => (n === i ? k : v)))}
                className={`press flex min-h-12 flex-col items-center justify-center rounded-[20px] border-2 border-ink px-3 py-1 ${state}`}
              >
                <span lang="ja" className="font-jp text-[20px] leading-[1.4] font-medium">
                  {done && isAns ? "✓ " : done && isSel ? "✕ " : ""}
                  {c}
                </span>
                {showVi ? <span className="text-[14px] leading-[1.3] text-ink-2">{q.choices_vi[k]}</span> : null}
              </button>
            );
          })}
        </div>
        <div aria-live="polite">
          {done ? (
            <>
              <p className={`text-base font-bold ${right ? "text-good" : "text-bad"}`}>{right ? "✓ Đúng" : "✕ Sai"}</p>
              <p className="mt-1 text-base">{q.explain_vi}</p>
            </>
          ) : null}
        </div>
      </Card>
    );
  }

  return (
    <section ref={sectionRef} tabIndex={-1} aria-labelledby="r-questions" className="mt-10 outline-none">
      <SectionTitle id="r-questions">Câu hỏi</SectionTitle>

      {!done ? (
        <>
          <ol aria-label="Tiến độ trả lời" className="m-0 mt-4 flex list-none gap-2 p-0">
            {qs.map((_, i) => (
              <li
                key={i}
                aria-current={i === step ? "step" : undefined}
                className={`h-2 flex-1 rounded-full ${i === step ? "bg-ink" : picked[i] !== null ? "bg-teal" : "bg-hair"}`}
              >
                <span className="sr-only">
                  Câu {i + 1}
                  {picked[i] !== null ? ", đã chọn" : ""}
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-4" data-testid="question-step">
            {card(step)}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <Button variant="secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>
              <span aria-hidden="true">←</span>
              Câu trước
            </Button>
            {step < last ? (
              <Button disabled={picked[step] === null} onClick={() => setStep(step + 1)}>
                Câu tiếp
                <span aria-hidden="true">→</span>
              </Button>
            ) : (
              <Button size="lg" disabled={!allPicked} onClick={submit}>
                Nộp bài
              </Button>
            )}
          </div>
          {step === last && !allPicked ? <p className="mt-2 text-base text-ink-2">Chọn đủ {qs.length} câu để nộp bài.</p> : null}
        </>
      ) : (
        <div aria-live="polite" className="mt-4 flex flex-col gap-4">
          <div ref={resultRef} tabIndex={-1} className="outline-none">
          {score ? (
            <Card tone="hero" className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[24px] leading-[1.2] font-extrabold">
                Đúng {score.correct}/{score.total} câu
              </p>
              <Button variant="onHero" onClick={reset}>
                Làm lại
              </Button>
            </Card>
          ) : null}
          </div>
          {save === "saving" ? <Notice tone="info">Đang lưu kết quả…</Notice> : null}
          {save === "saved" && dup ? <Notice tone="info">Hôm nay bạn đã nộp bài này, nên điểm XP không cộng thêm.</Notice> : null}
          {save === "error" ? (
            <div>
              <Notice tone="warn">Chưa lưu được kết quả, cần mạng.</Notice>
              <Button className="mt-3" variant="secondary" onClick={() => persist(submitted as number[], submittedDay.current)}>
                Thử lại
              </Button>
            </div>
          ) : null}
          <ol className="m-0 flex list-none flex-col gap-4 p-0">
            {qs.map((_, i) => (
              <li key={i}>{card(i)}</li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
