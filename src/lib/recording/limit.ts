/** Số bản ghi âm tối đa mỗi người dùng trên một máy (đặc tả G mục 3). */
export const MAX_RECORDINGS = 60;

/** Khóa cần xóa để còn tối đa `max` bản: xóa bản cũ nhất (createdAt nhỏ nhất) trước. */
export function keysToEvict(rows: { key: string; createdAt: number }[], max: number = MAX_RECORDINGS): string[] {
  const extra = rows.length - max;
  if (extra <= 0) return [];
  return rows
    .slice()
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(0, extra)
    .map((r) => r.key);
}
