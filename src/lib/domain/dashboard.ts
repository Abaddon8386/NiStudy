/** Số hiển thị ở trang chính tính phía client (FR-21, FR-24). */

export const DEFAULT_SECONDS_PER_REVIEW = 20;

/**
 * Kẹp số giây mỗi thẻ lấy từ trung vị thật: dưới 10 s là bấm lướt (một thẻ cần lật, nhớ lại, chấm) nên ước tính
 * sẽ quá thấp ("40 thẻ, 1 phút"); trên 60 s thường là bỏ dở giữa chừng nên quá cao.
 */
export const MIN_SECONDS_PER_REVIEW = 10;
export const MAX_SECONDS_PER_REVIEW = 60;

/** Phút ước tính = ceil(số thẻ x giây mỗi lượt / 60); 0 khi hàng đợi rỗng. Giây mỗi lượt (trung vị) được kẹp [10, 60]. */
export function estimateMinutes(queueSize: number, medianSeconds: number | null): number {
  if (queueSize <= 0) return 0;
  const sec =
    medianSeconds === null || !Number.isFinite(medianSeconds)
      ? DEFAULT_SECONDS_PER_REVIEW
      : Math.min(MAX_SECONDS_PER_REVIEW, Math.max(MIN_SECONDS_PER_REVIEW, medianSeconds));
  return Math.ceil((queueSize * sec) / 60);
}

export type ExamCountdown =
  | null
  | { kind: "today" }
  | { kind: "days"; days: number }
  | { kind: "past" };

/** Đếm ngược ngày thi; cả hai tham số là "YYYY-MM-DD". */
export function examCountdown(examDate: string | null, today: string): ExamCountdown {
  if (!examDate) return null;
  const days = Math.round(
    (Date.parse(`${examDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000,
  );
  if (days === 0) return { kind: "today" };
  return days > 0 ? { kind: "days", days } : { kind: "past" };
}
