import type { SessionCard } from "@/lib/domain/queue";
import { createClient } from "@/lib/supabase/client";
import { savedFromCard, type SavedInput } from "@/lib/saved";
import {
  buildHeatGrid,
  buildReadiness,
  describeCard,
  gridStart,
  pickLapsed,
  quizScores,
  type CardRef,
  type HeatGrid,
  type QuizScore,
  type Readiness,
} from "@/lib/stats";
import { fetchAllPages } from "./fetch-all";

/** Quá hạn này coi là mất mạng (như trắc nghiệm, FR-26). */
export const STATS_LOAD_TIMEOUT_MS = 10_000;

export interface LapsedItem {
  id: string;
  kind: string;
  level: string | null;
  text: string;
  reading: string;
  hanViet: string | null;
  meaning: string;
  lapses: number;
  /** Dữ liệu cho nút ★ (chỉ vocab và kanji); null thì không có nút. */
  saved: SavedInput | null;
}

export interface StatsData {
  readiness: Readiness;
  heat: HeatGrid;
  lapsed: LapsedItem[];
  quizzes: QuizScore[];
}
export type StatsLoadResult = { ok: true; data: StatsData } | { ok: false };

const DETAIL_TABLE: Record<string, { table: string; columns: string }> = {
  vocab: { table: "vocab_details", columns: "card_id,word,reading,meaning_vi" },
  kanji: { table: "kanji_details", columns: "card_id,kanji,han_viet_main,meaning_vi,on_readings,kun_readings" },
  kana: { table: "kana_details", columns: "card_id,kana,romaji" },
  grammar: { table: "grammar_details", columns: "card_id,title,meaning_vi" },
};

async function loadAll(userId: string, today: string): Promise<StatsData> {
  const db = createClient();
  const since = gridStart(today);
  const [cards, states, logs, quizRows] = await Promise.all([
    fetchAllPages<CardRef>((a, b) =>
      db.from("cards").select("id,kind,level").eq("published", true).order("id").range(a, b),
    ),
    fetchAllPages<{ card_id: string; state: number; scheduled_days: number; lapses: number }>((a, b) =>
      db.from("card_states").select("card_id,state,scheduled_days,lapses").eq("user_id", userId).order("card_id").range(a, b),
    ),
    fetchAllPages<{ study_date: string; review_id: string }>((a, b) =>
      db
        .from("review_logs")
        .select("study_date,review_id")
        .eq("user_id", userId)
        .gte("study_date", since)
        .lte("study_date", today)
        .order("study_date")
        .order("review_id")
        .range(a, b),
    ),
    db
      .from("quiz_attempts")
      .select("study_date,correct,finished_at")
      .eq("user_id", userId)
      .order("finished_at", { ascending: false })
      .limit(10),
  ]);
  if (quizRows.error) throw new Error(quizRows.error.message);

  const top = pickLapsed(states, cards);
  const idsByKind = new Map<string, string[]>();
  for (const { card } of top) idsByKind.set(card.kind, [...(idsByKind.get(card.kind) ?? []), card.id]);
  const details = new Map<string, Record<string, unknown>>();
  await Promise.all(
    [...idsByKind].map(async ([kind, ids]) => {
      const src = DETAIL_TABLE[kind];
      if (!src) return;
      const { data, error } = await db.from(src.table).select(src.columns).in("card_id", ids);
      if (error) throw new Error(error.message);
      for (const row of (data ?? []) as unknown as Record<string, unknown>[]) details.set(String(row.card_id), row);
    }),
  );
  const lapsed: LapsedItem[] = [];
  for (const { card, lapses } of top) {
    const row = details.get(card.id);
    const text = describeCard(card.kind, row);
    if (!text) continue;
    const level = card.level === "N5" || card.level === "N4" ? card.level : null;
    const saved =
      card.kind === "vocab" || card.kind === "kanji"
        ? savedFromCard({ card: { id: card.id, kind: card.kind, level }, details: row, state: null, isNew: false } as unknown as SessionCard)
        : null;
    lapsed.push({ id: card.id, kind: card.kind, level: card.level, ...text, lapses, saved });
  }

  return {
    readiness: buildReadiness(cards, states),
    heat: buildHeatGrid(logs.map((l) => l.study_date), today),
    lapsed,
    quizzes: quizScores(quizRows.data ?? []),
  };
}

/** Tải thống kê của người dùng; lỗi hoặc quá 10 giây là `ok: false` (coi như mất mạng). */
export async function loadStats(userId: string, today: string): Promise<StatsLoadResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("timeout")), STATS_LOAD_TIMEOUT_MS);
    });
    return { ok: true, data: await Promise.race([loadAll(userId, today), timeout]) };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}
