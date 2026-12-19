import type { CardRef } from "./readiness";

export const LAPSED_MIN = 3;
export const LAPSED_LIMIT = 20;

export interface LapseRef {
  card_id: string;
  lapses: number;
}

/** Thẻ hay quên: published, quên từ 3 lần, nhiều lần nhất trước (hòa thì theo id), tối đa 20. */
export function pickLapsed(
  states: readonly LapseRef[],
  cards: readonly CardRef[],
  limit: number = LAPSED_LIMIT,
): { card: CardRef; lapses: number }[] {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const out: { card: CardRef; lapses: number }[] = [];
  for (const s of states) {
    const card = byId.get(s.card_id);
    if (card && s.lapses >= LAPSED_MIN) out.push({ card, lapses: s.lapses });
  }
  out.sort((a, b) => b.lapses - a.lapses || (a.card.id < b.card.id ? -1 : a.card.id > b.card.id ? 1 : 0));
  return out.slice(0, Math.max(0, limit));
}

export interface LapsedText {
  text: string;
  reading: string;
  hanViet: string | null;
  meaning: string;
}

/** Chữ hiển thị của một thẻ theo loại, từ dòng chi tiết thô (thiếu chi tiết thì null). */
export function describeCard(kind: string, d: Record<string, unknown> | null | undefined): LapsedText | null {
  if (!d) return null;
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  if (kind === "vocab") return d.word ? { text: s(d.word), reading: s(d.reading), hanViet: null, meaning: s(d.meaning_vi) } : null;
  if (kind === "kanji") {
    return d.kanji ? { text: s(d.kanji), reading: "", hanViet: s(d.han_viet_main) || null, meaning: s(d.meaning_vi) } : null;
  }
  if (kind === "kana") return d.kana ? { text: s(d.kana), reading: s(d.romaji), hanViet: null, meaning: "" } : null;
  if (kind === "grammar") return d.title ? { text: s(d.title), reading: "", hanViet: null, meaning: s(d.meaning_vi) } : null;
  return null;
}
