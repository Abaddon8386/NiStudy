/**
 * Định dạng âm đọc kanji từ KANJIDIC2 cho người học (chỉ để HIỂN THỊ; dữ liệu gốc không đổi).
 * KANJIDIC dùng "-" cho tiền tố/hậu tố ("ひと-", "-び") và "." tách gốc với okurigana ("ひと.つ", "-あ.げる").
 * Kết quả: `stem` là phần gốc, `okuri` là phần đuôi chia ("" nếu không có); mục trùng gốc được gộp
 * (bỏ "ひと" trơn khi đã có "ひと(つ)").
 */
export interface FormattedReading {
  stem: string;
  okuri: string;
  /** Chuỗi thuần để đọc/so sánh: "ひと(つ)". */
  text: string;
}

export function formatKanjiReadings(raw: readonly string[]): FormattedReading[] {
  const out: FormattedReading[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    const cleaned = r.trim().replace(/^-+|-+$/g, "");
    const dot = cleaned.indexOf(".");
    const stem = (dot < 0 ? cleaned : cleaned.slice(0, dot)).replace(/[-.]/g, "");
    const okuri = dot < 0 ? "" : cleaned.slice(dot + 1).replace(/[-.]/g, "");
    if (!stem) continue;
    const text = okuri ? `${stem}(${okuri})` : stem;
    if (seen.has(text)) continue;
    seen.add(text);
    out.push({ stem, okuri, text });
  }
  const withOkuri = new Set(out.filter((x) => x.okuri).map((x) => x.stem));
  return out.filter((x) => x.okuri || !withOkuri.has(x.stem));
}
