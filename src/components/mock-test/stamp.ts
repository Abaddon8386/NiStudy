/** Mốc tự đánh giá để đóng dấu 合格 trên phiếu điểm (không phải thang điểm JLPT). */
export const PASS_PCT = 60;

export type ResultStamp = { glyph: string; label: string; pass: boolean };

/** Chỉ để HIỂN THỊ: dấu trên phiếu điểm theo tỷ lệ đúng. Không đổi cách chấm. */
export function resultStamp(pct: number): ResultStamp {
  return pct >= PASS_PCT
    ? { glyph: "合格", label: `Đạt mốc ${PASS_PCT}%`, pass: true }
    : { glyph: "がんばれ", label: `Mốc đạt là ${PASS_PCT}%. Cố thêm chút nữa.`, pass: false };
}
