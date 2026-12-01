import { MOCK_DURATION_MS, type Answers, type MockTest, type SectionId } from "./types";

export type QuestionOutcome = "correct" | "wrong" | "blank";

export interface SectionScore {
  id: SectionId;
  title: string;
  correct: number;
  total: number;
  answered: number;
  /** 0..100, làm tròn; phần không có câu là 0. */
  pct: number;
}

export interface MockScore {
  sections: SectionScore[];
  correct: number;
  total: number;
  answered: number;
  pct: number;
  /** Phần có tỷ lệ đúng thấp nhất; null khi mọi phần đều đúng hết (hoặc không có câu). */
  weakest: SectionId | null;
  outcomes: Record<string, QuestionOutcome>;
}

const pctOf = (c: number, t: number) => (t > 0 ? Math.round((c / t) * 100) : 0);

/** Chấm theo phần. `answers[id]` là chỉ số lựa chọn (đã trộn); thiếu hoặc không hợp lệ là chưa làm. Không quy đổi thang điểm JLPT. */
export function scoreMockTest(test: MockTest, answers: Answers): MockScore {
  const outcomes: Record<string, QuestionOutcome> = {};
  const sections: SectionScore[] = test.sections.map((s) => {
    let correct = 0;
    let answered = 0;
    for (const q of s.questions) {
      const a = answers[q.id];
      const has = typeof a === "number" && Number.isInteger(a) && a >= 0 && a < q.options.length;
      if (!has) outcomes[q.id] = "blank";
      else {
        answered++;
        if (a === q.correct) {
          correct++;
          outcomes[q.id] = "correct";
        } else outcomes[q.id] = "wrong";
      }
    }
    return { id: s.id, title: s.title, correct, total: s.questions.length, answered, pct: pctOf(correct, s.questions.length) };
  });
  const correct = sections.reduce((n, s) => n + s.correct, 0);
  const total = sections.reduce((n, s) => n + s.total, 0);
  const answered = sections.reduce((n, s) => n + s.answered, 0);
  const withQs = sections.filter((s) => s.total > 0);
  let weakest: SectionId | null = null;
  if (withQs.length > 0) {
    const min = withQs.reduce((m, s) => (s.pct < m.pct ? s : m), withQs[0]);
    weakest = min.pct < 100 ? min.id : null;
  }
  return { sections, correct, total, answered, pct: pctOf(correct, total), weakest, outcomes };
}

export function remainingMs(startedAt: number, now: number, duration: number = MOCK_DURATION_MS): number {
  return Math.max(0, startedAt + duration - now);
}
export function isExpired(startedAt: number, now: number, duration: number = MOCK_DURATION_MS): boolean {
  return remainingMs(startedAt, now, duration) <= 0;
}

/** mm:ss từ số mili giây (làm tròn lên giây). */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(s / 60))}:${p(s % 60)}`;
}
