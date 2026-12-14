import { estimateMinutes } from "@/lib/domain/dashboard";
import type { CardKind, SessionCard } from "@/lib/domain/queue";
import { mainText } from "./card-faces";

/** Thứ tự hiển thị loại thẻ ở màn bắt đầu (cùng thứ tự chu kỳ thẻ mới, FR-13). */
export const START_KIND_ORDER: readonly CardKind[] = ["kana", "kanji", "vocab", "grammar"];

/** Số mẫu thẻ tối đa ở màn bắt đầu. */
export const START_SAMPLE_MAX = 4;

export interface StartSummary {
  total: number;
  due: number;
  fresh: number;
  /** Chỉ các loại có thẻ, theo START_KIND_ORDER. */
  kinds: { kind: CardKind; count: number }[];
  /** Mặt trước của vài thẻ đầu (chữ/tên mẫu câu), không lộ nghĩa hay cách đọc. */
  samples: { id: string; kind: CardKind; text: string }[];
  /** Ước tính theo trung vị giây/thẻ 7 ngày nếu có (như trang chính), không thì mặc định FR-21 (20 giây mỗi thẻ). */
  minutes: number;
}

/**
 * Tổng hợp hàng chờ của phiên cho màn "Hôm nay ôn". Hàm thuần, dùng đúng dữ liệu đã tải
 * (không thêm request). Mẫu: các thẻ đầu theo thứ tự phiên, bỏ thẻ trùng chữ, chỉ lấy mặt trước.
 */
export function summarizeStart(cards: readonly SessionCard[], medianSeconds: number | null = null): StartSummary {
  const counts = new Map<CardKind, number>();
  let fresh = 0;
  for (const c of cards) {
    counts.set(c.card.kind, (counts.get(c.card.kind) ?? 0) + 1);
    if (c.isNew) fresh++;
  }
  const seen = new Set<string>();
  const samples: StartSummary["samples"] = [];
  for (const c of cards) {
    if (samples.length >= START_SAMPLE_MAX) break;
    const text = mainText(c);
    if (!c.details || seen.has(text)) continue;
    seen.add(text);
    samples.push({ id: c.card.id, kind: c.card.kind, text });
  }
  return {
    total: cards.length,
    due: cards.length - fresh,
    fresh,
    kinds: START_KIND_ORDER.filter((k) => counts.has(k)).map((kind) => ({ kind, count: counts.get(kind)! })),
    samples,
    minutes: estimateMinutes(cards.length, medianSeconds),
  };
}
