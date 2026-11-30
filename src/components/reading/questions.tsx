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
  const [save, setSave] = useState<SaveState>("idle");
  const [dup, setDup] = useState(false);
  const seq = useRef(0);
  const submittedDay = useRef("");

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
  }

  function reset() {
    seq.current++;
    setPicked(qs.map(() => null));
    setSubmitted(null);
    setSave("idle");
    setDup(false);
  }

  return (
    <section aria-labelledby="r-questions" className="mt-10">
      <SectionTitle id="r-questions">Câu hỏi</SectionTitle>
      <ol className="m-0 mt-4 flex list-none flex-col gap-4 p-0">
        {qs.map((q, i) => {
          const sel = picked[i];
          const done = submitted !== null;
          const right = score?.perQuestion[i] === true;
          return (
            <li key={i}>
              <Card tone="sand" className="flex flex-col gap-3">
                <p className="text-[14px] font-bold text-ink-2">Câu {i + 1}</p>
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
                      <p className={`text-base font-bold ${right ? "text-good" : "text-bad"}`}>
                        {right ? "✓ Đúng" : "✕ Sai"}
                      </p>
                      <p className="mt-1 text-base">{q.explain_vi}</p>
                    </>
                  ) : null}
                </div>
              </Card>
            </li>
          );
        })}
      </ol>

      {!score ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="lg" disabled={!allPicked} onClick={submit}>
            Nộp bài
          </Button>
          {!allPicked ? <p className="text-base text-ink-2">Chọn đủ {qs.length} câu để nộp bài.</p> : null}
        </div>
      ) : (
        <div aria-live="polite" className="mt-4 flex flex-col gap-3">
          <Card tone="hero" className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[24px] leading-[1.2] font-extrabold">
              Đúng {score.correct}/{score.total} câu
            </p>
            <Button variant="onHero" onClick={reset}>
              Làm lại
            </Button>
          </Card>
          {save === "saving" ? <Notice tone="info">Đang lưu kết quả…</Notice> : null}
          {save === "saved" ? (
            <Notice tone="success">
              {dup ? "Hôm nay bạn đã nộp bài này, nên điểm XP không cộng thêm." : "Đã lưu kết quả."}
            </Notice>
          ) : null}
          {save === "error" ? (
            <div>
              <Notice tone="warn">Chưa lưu được kết quả, cần mạng.</Notice>
              <Button className="mt-3" variant="secondary" onClick={() => persist(submitted as number[], submittedDay.current)}>
                Thử lại
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
