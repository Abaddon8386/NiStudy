import type { CardKind, SessionCard } from "@/lib/domain/queue";
import { skillById, toneClass, type SkillTone } from "@/ui/skills";

interface Kind {
  label: string;
  glyph: string;
  tone: SkillTone;
}

/** Nhận diện loại thẻ: kana và ngữ pháp lấy từ skills.ts; kanji (seal) và từ vựng (ink) có dải riêng. */
export function kindOf(card: SessionCard): Kind {
  return kindInfo(card.card.kind);
}

/** Nhận diện theo loại thẻ (không cần thẻ cụ thể), dùng cho màn bắt đầu. */
export function kindInfo(kind: CardKind): Kind {
  switch (kind) {
    case "kana": {
      const s = skillById("kana");
      return { label: "Kana", glyph: s.glyph, tone: s.tone };
    }
    case "grammar": {
      const s = skillById("ngu-phap");
      return { label: "Ngữ pháp", glyph: s.glyph, tone: s.tone };
    }
    case "kanji":
      return { label: "Kanji", glyph: "漢", tone: "seal" };
    default:
      return { label: "Từ vựng", glyph: "語", tone: "ink" };
  }
}

/** Màu bóng lệch của thẻ (CSS) theo loại thẻ; marker dùng vàng đậm hơn để còn thấy trên nền washi. */
export function kindShadow(card: SessionCard): string {
  const t = kindOf(card).tone;
  return t === "marker" ? "#d9a91a" : `var(--${t})`;
}

/** Dải màu đầu thẻ: chữ Nhật đại diện + nhãn loại ≥14px. */
export function KindBand({ card }: { card: SessionCard }) {
  const k = kindOf(card);
  return (
    <div data-kind={card.card.kind} className={`flex min-h-12 items-center gap-3 px-6 py-2 lg:px-10 ${toneClass[k.tone]}`}>
      <span aria-hidden="true" lang="ja" className="font-jp text-[22px] leading-none font-bold">
        {k.glyph}
      </span>
      <span className="text-[15px] font-bold">{k.label}</span>
    </div>
  );
}
