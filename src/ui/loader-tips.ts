// Mẹo Hán Việt hiện ở màn chờ. Danh sách cố định (không lấy từ dữ liệu để màn chờ không phụ thuộc mạng).
export interface LoaderTip {
  ja: string;
  hv: string; // âm Hán Việt, viết HOA
  vi: string;
}

export const LOADER_TIPS: readonly LoaderTip[] = [
  { ja: "読", hv: "ĐỘC", vi: "đọc" },
  { ja: "聞", hv: "VĂN", vi: "nghe" },
  { ja: "話", hv: "THOẠI", vi: "nói chuyện" },
  { ja: "文", hv: "VĂN", vi: "câu, văn" },
  { ja: "会", hv: "HỘI", vi: "gặp" },
  { ja: "道", hv: "ĐẠO", vi: "con đường" },
  { ja: "今", hv: "KIM", vi: "bây giờ" },
  { ja: "学", hv: "HỌC", vi: "học" },
  { ja: "日", hv: "NHẬT", vi: "ngày, mặt trời" },
  { ja: "本", hv: "BẢN", vi: "sách, gốc" },
  { ja: "問", hv: "VẤN", vi: "hỏi" },
  { ja: "遊", hv: "DU", vi: "chơi" },
];

/** Chỉ số mẹo kế tiếp, quay vòng. Độ dài không hợp lệ thì về 0. */
export function nextTipIndex(current: number, length: number = LOADER_TIPS.length): number {
  if (!Number.isInteger(length) || length <= 0) return 0;
  const base = Number.isInteger(current) ? current : -1;
  return (((base + 1) % length) + length) % length;
}
