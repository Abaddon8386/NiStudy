import { percent } from "./readiness";
import { formatDayMonth } from "./heatmap";

export const QUIZ_TOTAL = 10;
export const SCORES_MAX = 10;

export interface QuizRow {
  study_date: string;
  correct: number;
  finished_at: string;
}
export interface QuizScore {
  date: string; // dd/MM
  correct: number;
  total: number;
  pct: number;
}

/** Trắc nghiệm gần nhất trước, tối đa 10; mỗi lần 10 câu. */
export function quizScores(rows: readonly QuizRow[]): QuizScore[] {
  return [...rows]
    .sort((a, b) => (a.finished_at < b.finished_at ? 1 : a.finished_at > b.finished_at ? -1 : 0))
    .slice(0, SCORES_MAX)
    .map((r) => ({
      date: formatDayMonth(r.study_date),
      correct: r.correct,
      total: QUIZ_TOTAL,
      pct: percent(r.correct, QUIZ_TOTAL),
    }));
}

export interface MockRow {
  level: string;
  finishedAt: number;
  correct: number;
  total: number;
}
export interface MockScore {
  level: string;
  date: string; // dd/MM theo giờ địa phương
  correct: number;
  total: number;
  pct: number;
  pass: boolean;
}

/** Lịch sử thi thử (đã mới nhất trước), tối đa 10; `pass` = đạt mốc tự đánh giá `passPct`. */
export function mockScores(rows: readonly MockRow[], passPct: number): MockScore[] {
  return rows.slice(0, SCORES_MAX).map((r) => {
    const d = new Date(r.finishedAt);
    const pct = percent(r.correct, r.total);
    return {
      level: r.level,
      date: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`,
      correct: r.correct,
      total: r.total,
      pct,
      pass: pct >= passPct,
    };
  });
}
