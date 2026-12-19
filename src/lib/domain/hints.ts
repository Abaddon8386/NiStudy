import type { KanjiDetails, SessionCard, VocabDetails } from "./queue";

/** Một tầng gợi ý ở mặt trước thẻ ôn (vocab, kanji). `ja`: chữ Nhật, hiển thị bằng font Nhật. */
export interface Hint {
  label: string;
  text: string;
  ja?: boolean;
}

const firstChar = (s: string): string => Array.from(s.normalize("NFC"))[0] ?? "";

/**
 * Chữ cái đầu mỗi từ của nghĩa đầu tiên ("học sinh; trò" → "h… s…").
 * Bỏ phần trong ngoặc; null nếu không còn chữ nào.
 */
export function meaningInitials(meaning: string | null | undefined): string | null {
  if (!meaning) return null;
  const first = meaning
    .normalize("NFC")
    .replace(/[(（][^)）]*[)）]/g, " ")
    .split(/[;,，；]/)
    .map((s) => s.trim())
    .find((s) => s.length > 0);
  if (!first) return null;
  const parts = first
    .split(/\s+/)
    .map(firstChar)
    .filter((c) => /\p{L}/u.test(c))
    .map((c) => `${c}…`);
  return parts.length > 0 ? parts.join(" ") : null;
}

function vocabHints(v: VocabDetails): Hint[] {
  const out: Hint[] = [];
  if (v.reading && v.reading !== v.word) out.push({ label: "Cách đọc", text: v.reading, ja: true });
  const init = meaningInitials(v.meaning_vi);
  if (init) out.push({ label: "Nghĩa bắt đầu bằng", text: init });
  return out;
}

function kanjiHints(k: KanjiDetails): Hint[] {
  const out: Hint[] = [];
  const ex = k.examples?.[0];
  if (ex?.word) {
    out.push({ label: "Từ có chữ này", text: ex.reading ? `${ex.word}（${ex.reading}）` : ex.word, ja: true });
  } else {
    const readings = [...(k.on_readings ?? []), ...(k.kun_readings ?? [])]
      .map((r) => r.replace(/[.\-]/g, ""))
      .filter((r) => r.length > 0)
      .slice(0, 3);
    if (readings.length > 0) out.push({ label: "Từ có chữ này", text: readings.join("、"), ja: true });
  }
  const c = firstChar(k.han_viet_main ?? "");
  if (c) out.push({ label: "Âm Hán Việt bắt đầu bằng", text: `${c.toLocaleUpperCase("vi")}…` });
  return out;
}

/** Các tầng gợi ý của thẻ, từ nhẹ đến rõ; rỗng với kana, ngữ pháp hoặc thẻ thiếu dữ liệu. */
export function hintsFor(card: SessionCard): Hint[] {
  const d = card.details;
  if (!d) return [];
  if (card.card.kind === "vocab") return vocabHints(d as VocabDetails);
  if (card.card.kind === "kanji") return kanjiHints(d as KanjiDetails);
  return [];
}
