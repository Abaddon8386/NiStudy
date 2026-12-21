import { fetchAllPages } from "@/lib/learning/fetch-all";
import { QUIZ_LOAD_TIMEOUT_MS } from "@/lib/learning/quiz";
import { createClient } from "@/lib/supabase/client";
import { buildLookupIndex, type LookupCard, type LookupIndex } from "./lookup";

interface CardRow {
  id: string;
  kind: string;
  level: string | null;
}
interface VocabRow {
  card_id: string;
  word: string | null;
  reading: string | null;
  meaning_vi: string | null;
  example_ja: string | null;
  example_vi: string | null;
}
interface KanjiRow {
  card_id: string;
  kanji: string | null;
  han_viet_main: string | null;
  meaning_vi: string | null;
  on_readings: string[] | null;
  kun_readings: string[] | null;
}

/** Chỉ đọc nội dung đã published; không đụng tiến độ người học (card_states). */
async function loadIndex(): Promise<LookupIndex> {
  const db = createClient();
  const [cards, vocab, kanji] = await Promise.all([
    fetchAllPages<CardRow>((a, b) =>
      db.from("cards").select("id,kind,level").eq("published", true).in("kind", ["vocab", "kanji"]).order("id").range(a, b),
    ),
    fetchAllPages<VocabRow>((a, b) => db.from("vocab_details").select("card_id,word,reading,meaning_vi,example_ja,example_vi").order("card_id").range(a, b)),
    fetchAllPages<KanjiRow>((a, b) =>
      db.from("kanji_details").select("card_id,kanji,han_viet_main,meaning_vi,on_readings,kun_readings").order("card_id").range(a, b),
    ),
  ]);
  const vById = new Map(vocab.map((r) => [r.card_id, r]));
  const kById = new Map(kanji.map((r) => [r.card_id, r]));
  const pool: LookupCard[] = [];
  for (const c of cards) {
    if (c.kind === "vocab") {
      const d = vById.get(c.id);
      pool.push({ id: c.id, kind: "vocab", level: c.level, text: d?.word ?? null, reading: d?.reading ?? null, meaningVi: d?.meaning_vi ?? null, hanViet: null, example: d?.example_ja ? { ja: d.example_ja, vi: d.example_vi ?? "" } : null });
    } else if (c.kind === "kanji") {
      const d = kById.get(c.id);
      pool.push({
        id: c.id,
        kind: "kanji",
        level: c.level,
        text: d?.kanji ?? null,
        reading: null,
        meaningVi: d?.meaning_vi ?? null,
        hanViet: d?.han_viet_main ?? null,
        onReadings: d?.on_readings ?? [],
        kunReadings: d?.kun_readings ?? [],
      });
    }
  }
  return buildLookupIndex(pool);
}

let cached: LookupIndex | null = null;
let inflight: Promise<LookupIndex | null> | null = null;

/** Chỉ tải khi gọi lần đầu; cache cho cả phiên trang. Lỗi/offline/quá giờ trả null và không cache (gọi lại để thử lại). */
export function getLookupIndex(): Promise<LookupIndex | null> {
  if (cached) return Promise.resolve(cached);
  inflight ??= (async () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), QUIZ_LOAD_TIMEOUT_MS);
      });
      cached = await Promise.race([loadIndex(), timeout]);
      return cached;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      inflight = null;
    }
  })();
  return inflight;
}

/** Chỉ dùng trong test. */
export function resetLookupCache() {
  cached = null;
  inflight = null;
}
