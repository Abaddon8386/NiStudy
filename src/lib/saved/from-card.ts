import { formatKanjiReadings } from "@/lib/domain/kanji-reading";
import type { KanjiDetails, SessionCard, VocabDetails } from "@/lib/domain/queue";
import type { SavedInput } from "./saved";

/** Dữ liệu lưu từ một thẻ ôn; chỉ vocab và kanji có đủ chi tiết mới lưu được (còn lại null). */
export function savedFromCard(card: SessionCard): SavedInput | null {
  const d = card.details;
  if (!d) return null;
  const level = card.card.level === "N5" || card.card.level === "N4" ? card.card.level : null;
  if (card.card.kind === "vocab") {
    const v = d as VocabDetails;
    if (!v.word) return null;
    return { id: card.card.id, kind: "vocab", text: v.word, reading: v.reading ?? "", hanViet: null, meaning: v.meaning_vi ?? "", level };
  }
  if (card.card.kind === "kanji") {
    const k = d as KanjiDetails;
    if (!k.kanji) return null;
    const reading = formatKanjiReadings([...(k.on_readings ?? []), ...(k.kun_readings ?? [])])
      .slice(0, 4)
      .map((r) => (r.okuri ? `${r.stem}(${r.okuri})` : r.stem))
      .join("、");
    return { id: card.card.id, kind: "kanji", text: k.kanji, reading, hanViet: k.han_viet_main || null, meaning: k.meaning_vi ?? "", level };
  }
  return null;
}
