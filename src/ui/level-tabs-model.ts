export type LessonLevel = "N5" | "N4";
export const LESSON_LEVELS: LessonLevel[] = ["N5", "N4"];

/**
 * Dòng chữ nhỏ dưới tên cấp trên tab: "69 bài", "69 bài · đã học 3" (chỉ khi biết số đã học và > 0),
 * "Sắp có" cho N4 chưa có bài; null khi chưa tải xong.
 */
export function levelTabCaption(level: LessonLevel, count: number | undefined, done: number | null): string | null {
  if (count === undefined) return null;
  if (count === 0) return level === "N4" ? "Sắp có" : null;
  return done !== null && done > 0 ? `${count} bài · đã học ${done}` : `${count} bài`;
}

/** Nhãn tiến độ ở khối đầu trang: "N5 · 1/20 bài". */
export function heroProgressText(done: number, total: number, label?: string): string {
  return `${label ? `${label} · ` : ""}${done}/${total} bài`;
}
