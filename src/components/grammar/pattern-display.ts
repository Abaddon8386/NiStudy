const LETTER: Record<string, string> = { "1": "A", "2": "B", "3": "C" };

/**
 * Chỉ để HIỂN THỊ: mẫu câu trong dữ liệu dùng N1/N2/N3 cho "danh từ 1/2/3", dễ nhầm với cấp JLPT.
 * Đổi thành A/B/C ("N1 は N2 です" -> "A は B です"). N4/N5 và V1/V2 giữ nguyên. Không sửa dữ liệu gốc.
 */
export function displayPattern(pattern: string): string {
  return pattern.replace(/(?<![A-Za-z0-9])N([123])(?![A-Za-z0-9])/g, (_m, d: string) => LETTER[d]);
}
