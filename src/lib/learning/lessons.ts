import { buildLessons, lessonCardIds, type Lesson, type LessonCardRef, type LessonLevel } from "@/lib/lessons";
import { createClient } from "@/lib/supabase/client";
import { fetchAllPages } from "./fetch-all";
import { createTtlCache } from "./ttl-cache";

/** Quá hạn này coi là mất mạng (như thống kê và trắc nghiệm, FR-26). */
export const LESSONS_LOAD_TIMEOUT_MS = 10_000;

export interface LessonsOverview {
  cards: LessonCardRef[];
  /** Id các thẻ người dùng đã có `card_states`. */
  learned: Set<string>;
}

export interface LessonItem {
  id: string;
  kind: "kanji" | "vocab" | "grammar";
  learned: boolean;
  /** Chữ Nhật (từ, kanji hoặc tiêu đề ngữ pháp). */
  text: string;
  reading: string | null;
  hanViet: string | null;
  meaning: string;
  /** Chỉ ngữ pháp: id dùng ở `/ngu-phap/[id]`. */
  pointId: string | null;
}

export interface LessonDetail {
  lesson: Lesson;
  lessonCount: number;
  items: { kanji: LessonItem[]; vocab: LessonItem[]; grammar: LessonItem[] };
}

async function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("timeout")), LESSONS_LOAD_TIMEOUT_MS);
    });
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** Nội dung published hầu như không đổi trong phiên: giữ kết quả thành công 30 phút. */
const LESSON_CARDS_TTL_MS = 30 * 60 * 1000;

async function fetchLessonCardsUncached(): Promise<LessonCardRef[]> {
  const db = createClient();
  return fetchAllPages<LessonCardRef>((a, b) =>
    db
      .from("cards")
      .select("id,kind,level,sort_order")
      .eq("published", true)
      .in("kind", ["kanji", "vocab", "grammar"])
      .in("level", ["N5", "N4"])
      .order("id")
      .range(a, b),
  );
}

// Cache theo module: chỉ chứa nội dung chung (không cá nhân) nên đăng xuất/đổi tài khoản không ảnh hưởng.
// Không cache `card_states` (fetchLearned) vì đổi mỗi khi ôn.
// Timeout nằm trong fetcher: request treo thì promise trong cache cũng hỏng và bị xóa, không kẹt 30 phút.
const lessonCardsCache = createTtlCache(() => withTimeout(fetchLessonCardsUncached()), LESSON_CARDS_TTL_MS);

/** Thẻ published kanji/vocab/grammar của cả hai cấp (id, loại, cấp, sort_order); có cache. */
export function fetchLessonCards(): Promise<LessonCardRef[]> {
  return lessonCardsCache.get();
}

/** Chỉ cho test: xóa cache thẻ bài. */
export function __resetLessonCardsCache(): void {
  lessonCardsCache.reset();
}

async function fetchLearned(userId: string): Promise<Set<string>> {
  const db = createClient();
  const rows = await fetchAllPages<{ card_id: string }>((a, b) =>
    db.from("card_states").select("card_id").eq("user_id", userId).order("card_id").range(a, b),
  );
  return new Set(rows.map((r) => r.card_id));
}

export type OverviewResult = { ok: true; data: LessonsOverview } | { ok: false };

/** Dữ liệu cho trang danh sách bài; lỗi hoặc quá 10 giây là `ok: false`. */
export async function loadLessonsOverview(userId: string): Promise<OverviewResult> {
  try {
    const [cards, learned] = await withTimeout(Promise.all([fetchLessonCards(), fetchLearned(userId)]));
    return { ok: true, data: { cards, learned } };
  } catch {
    return { ok: false };
  }
}

/** Id thẻ của một bài (cho `/luyen-tu?bai=`); null nếu bài không tồn tại, `ok: false` khi lỗi mạng. */
export async function loadLessonMembers(level: LessonLevel, number: number): Promise<{ ok: true; ids: Set<string> | null } | { ok: false }> {
  try {
    const cards = await withTimeout(fetchLessonCards());
    const lesson = buildLessons(cards, level)[number - 1];
    return { ok: true, ids: lesson ? new Set(lessonCardIds(lesson)) : null };
  } catch {
    return { ok: false };
  }
}

export type DetailResult = { ok: true; data: LessonDetail | null; learned: Set<string> } | { ok: false };

interface VocabRow { card_id: string; word: string | null; reading: string | null; meaning_vi: string | null }
interface KanjiRow { card_id: string; kanji: string | null; han_viet_main: string | null; meaning_vi: string | null }
interface GrammarRow { card_id: string; point_id: string | null; title: string | null; meaning_vi: string | null }

async function loadDetailAll(userId: string, level: LessonLevel, number: number): Promise<{ data: LessonDetail | null; learned: Set<string> }> {
  const db = createClient();
  const [cards, learned] = await Promise.all([fetchLessonCards(), fetchLearned(userId)]);
  const all = buildLessons(cards, level);
  const lesson = all[number - 1];
  if (!lesson) return { data: null, learned };
  const rows = async <T,>(table: string, columns: string, ids: string[]): Promise<Map<string, T>> => {
    if (ids.length === 0) return new Map();
    const { data, error } = await db.from(table).select(columns).in("card_id", ids);
    if (error) throw new Error(error.message);
    return new Map(((data ?? []) as unknown as (T & { card_id: string })[]).map((r) => [r.card_id, r]));
  };
  const [vocab, kanji, grammar] = await Promise.all([
    rows<VocabRow>("vocab_details", "card_id,word,reading,meaning_vi", lesson.ids.vocab),
    rows<KanjiRow>("kanji_details", "card_id,kanji,han_viet_main,meaning_vi", lesson.ids.kanji),
    rows<GrammarRow>("grammar_details", "card_id,point_id,title,meaning_vi", lesson.ids.grammar),
  ]);
  const items: LessonDetail["items"] = {
    vocab: lesson.ids.vocab.flatMap((id) => {
      const r = vocab.get(id);
      return r?.word ? [{ id, kind: "vocab" as const, learned: learned.has(id), text: r.word, reading: r.reading, hanViet: null, meaning: r.meaning_vi ?? "", pointId: null }] : [];
    }),
    kanji: lesson.ids.kanji.flatMap((id) => {
      const r = kanji.get(id);
      return r?.kanji ? [{ id, kind: "kanji" as const, learned: learned.has(id), text: r.kanji, reading: null, hanViet: r.han_viet_main, meaning: r.meaning_vi ?? "", pointId: null }] : [];
    }),
    grammar: lesson.ids.grammar.flatMap((id) => {
      const r = grammar.get(id);
      return r?.title ? [{ id, kind: "grammar" as const, learned: learned.has(id), text: r.title, reading: null, hanViet: null, meaning: r.meaning_vi ?? "", pointId: r.point_id }] : [];
    }),
  };
  return { data: { lesson, lessonCount: all.length, items }, learned };
}

/** Dữ liệu một bài: chi tiết hiển thị chỉ tải cho bài này. `data: null` khi bài không tồn tại. */
export async function loadLessonDetail(userId: string, level: LessonLevel, number: number): Promise<DetailResult> {
  try {
    const r = await withTimeout(loadDetailAll(userId, level, number));
    return { ok: true, ...r };
  } catch {
    return { ok: false };
  }
}
