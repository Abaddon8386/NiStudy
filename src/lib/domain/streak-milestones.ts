/** Mốc chuỗi ngày được ăn mừng. */
export const STREAK_MILESTONES: readonly number[] = [3, 7, 14, 30, 50, 100, 200, 365];

/**
 * Chuỗi ngày SAU phiên vừa xong. `streak` lấy từ get_dashboard: nếu hôm nay đã tính (studiedToday) thì giữ nguyên,
 * còn chưa (đây là phiên đầu tiên trong ngày, máy chủ chưa thấy lượt nào) thì cộng 1.
 */
export function streakAfterSession(streak: number, studiedToday: boolean): number {
  return studiedToday ? streak : streak + 1;
}

/** Mốc cần ăn mừng ngay bây giờ: chuỗi đúng bằng một mốc và mốc đó chưa từng ăn mừng; không thì null. */
export function milestoneToCelebrate(after: number, celebrated: readonly number[]): number | null {
  return STREAK_MILESTONES.includes(after) && !celebrated.includes(after) ? after : null;
}

/** Đọc danh sách mốc đã ăn mừng từ localStorage (chuỗi JSON); dữ liệu hỏng thì coi như chưa có. */
export function parseCelebrated(raw: string | null): number[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((n): n is number => typeof n === "number" && STREAK_MILESTONES.includes(n)) : [];
  } catch {
    return [];
  }
}

/** Câu ngắn kèm thẻ ăn mừng. */
export function milestoneLine(n: number): string {
  if (n >= 100) return "Một thói quen thật sự rồi. Giữ vững nhé!";
  if (n >= 30) return "Cả tháng học đều đặn, quá tuyệt!";
  if (n >= 7) return "Một tuần liền, thói quen đang thành hình.";
  return "Khởi đầu rất tốt. Mai quay lại nhé!";
}
