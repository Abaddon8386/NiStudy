/**
 * Luyện từ: logic thuần của hai trò (Ghép thẻ, Phản xạ). Dữ liệu và bộ sinh số ngẫu nhiên là tham số, không gọi mạng.
 * Dùng lại kiểu `QuizCard` của trắc nghiệm (từ vựng/kanji kèm cấp).
 */
import type { QuizCard, QuizKind, Rng } from "@/lib/domain/quiz";

export type GameLevel = "N5" | "N4";
export type { Rng };

export const MATCH_PAIRS = 6;
export const REFLEX_OPTIONS = 4;
export const REFLEX_SECONDS = 60;
/** Số thẻ tối thiểu của nguồn: ghép cần đủ cặp, phản xạ cần đủ đáp án. */
export const MIN_FOR_MATCH = MATCH_PAIRS;
export const MIN_FOR_REFLEX = REFLEX_OPTIONS;

const clean = (s: string | null | undefined) => (s ?? "").normalize("NFC").trim();

export function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Nghĩa tiếng Việt hiển thị của thẻ; kanji: "ÂM HÁN VIỆT · nghĩa". Rỗng nếu thiếu. */
export function viLabel(c: QuizCard): string {
  const meaning = clean(c.meaningVi);
  if (c.kind === "kanji") {
    const hv = clean(c.hanViet).toUpperCase();
    if (hv && meaning) return `${hv} · ${meaning}`;
    return hv || meaning;
  }
  return meaning;
}

const HAS_KANJI = /[㐀-鿿]/;
const KANJI_CH = /[㐀-䶿一-鿿豈-﫿々〆ヶ]/u;
const escapeRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * `漢字[かな]` cho `<Ruby>` với okurigana nằm ngoài ngoặc: 上げる/あげる → `上[あ]げる`, 食べ物/たべもの → `食[た]べ物[もの]`.
 * Chữ không có kanji hoặc không có cách đọc thì giữ nguyên; không khớp được cách đọc thì chỉ hiện chữ (không bao giờ lộ ngoặc thô).
 */
export function rubyMarkup(textRaw: string | null | undefined, readingRaw: string | null | undefined): string {
  const text = clean(textRaw);
  const reading = clean(readingRaw);
  if (!text || !reading || reading === text || !HAS_KANJI.test(text)) return text;
  // Chia chữ thành đoạn kanji / không kanji; đoạn kanji khớp lười (.+?), đoạn kana khớp nguyên văn trong cách đọc.
  const runs = text.match(/[㐀-䶿一-鿿豈-﫿々〆ヶ]+|[^㐀-䶿一-鿿豈-﫿々〆ヶ]+/gu) ?? [];
  const re = new RegExp(`^${runs.map((r) => (KANJI_CH.test(r[0]) ? "(.+?)" : escapeRe(r))).join("")}$`, "u");
  const m = re.exec(reading);
  if (!m) return text;
  let g = 1;
  return runs.map((r) => (KANJI_CH.test(r[0]) ? `${r}[${m[g++]}]` : r)).join("");
}

/** Chuỗi furigana cho `<Ruby>` của thẻ (chỉ từ vựng có kanji mới có furigana). Rỗng nếu thiếu chữ. */
export function jpRuby(c: QuizCard): string {
  return c.kind === "vocab" ? rubyMarkup(c.text, c.reading ?? "") : clean(c.text);
}

export const isUsable = (c: QuizCard) => clean(c.text) !== "" && viLabel(c) !== "";

/** Lọc theo cấp và loại, bỏ thẻ thiếu dữ liệu, bỏ thẻ trùng chữ hoặc trùng nghĩa (để không có hai đáp án giống nhau). */
export function filterCards(cards: readonly QuizCard[], level: GameLevel, kind: QuizKind): QuizCard[] {
  const seenText = new Set<string>();
  const seenLabel = new Set<string>();
  const out: QuizCard[] = [];
  for (const c of cards) {
    if (c.kind !== kind || c.level !== level || !isUsable(c)) continue;
    const t = clean(c.text);
    const l = viLabel(c).toLowerCase();
    if (seenText.has(t) || seenLabel.has(l)) continue;
    seenText.add(t);
    seenLabel.add(l);
    out.push(c);
  }
  return out;
}

export interface GameSource {
  /** Thẻ dùng để chơi (đã học nếu đủ, không thì cả giáo trình cùng cấp). */
  cards: QuizCard[];
  /** Toàn bộ thẻ cùng cấp/loại, dùng làm đáp án nhiễu. */
  pool: QuizCard[];
  /** true: người học chưa học đủ nên dùng thẻ giáo trình. */
  fallback: boolean;
}

/** Chọn nguồn từ: thẻ đã học nếu đủ `need`, không thì thẻ published cùng cấp. null nếu cả hai đều thiếu. Có `onlyIds` thì chỉ dùng thẻ của bài đó. */
export function pickSource(
  data: { learned: readonly QuizCard[]; pool: readonly QuizCard[] },
  level: GameLevel,
  kind: QuizKind,
  need: number,
  /** Giới hạn thẻ chơi trong các id này (một bài của lộ trình); `pool` vẫn là cả cấp để lấy đáp án nhiễu. */
  onlyIds?: ReadonlySet<string>,
): GameSource | null {
  const pool = filterCards(data.pool, level, kind);
  if (onlyIds) {
    const cards = pool.filter((c) => onlyIds.has(c.id));
    return cards.length >= need ? { cards, pool, fallback: false } : null;
  }
  const learnedIds = new Set(data.learned.map((c) => c.id));
  const learned = pool.filter((c) => learnedIds.has(c.id));
  if (learned.length >= need) return { cards: learned, pool, fallback: false };
  if (pool.length >= need) return { cards: pool, pool, fallback: true };
  return null;
}

// ---------- Ghép thẻ ----------

export type TileSide = "jp" | "vi";
export interface MatchTile {
  /** Duy nhất trong bảng. */
  key: string;
  pairId: string;
  side: TileSide;
  /** jp: chuỗi ruby; vi: nghĩa. */
  text: string;
}

/** Lưới 2×`pairs` ô: một ô chữ Nhật và một ô nghĩa cho mỗi thẻ, trộn ngẫu nhiên. Ném lỗi nếu thiếu thẻ. */
export function buildMatchBoard(cards: readonly QuizCard[], rng: Rng, pairs = MATCH_PAIRS): MatchTile[] {
  const picked = shuffle(cards.filter(isUsable), rng).slice(0, pairs);
  if (picked.length < pairs) throw new Error("not-enough-cards");
  const tiles: MatchTile[] = [];
  for (const c of picked) {
    tiles.push({ key: `${c.id}:jp`, pairId: c.id, side: "jp", text: jpRuby(c) });
    tiles.push({ key: `${c.id}:vi`, pairId: c.id, side: "vi", text: viLabel(c) });
  }
  return shuffle(tiles, rng);
}

/** Hai ô là một cặp khi cùng thẻ và khác phía (một Nhật, một Việt). */
export const isMatch = (a: MatchTile, b: MatchTile) => a.pairId === b.pairId && a.side !== b.side;

export interface MatchState {
  matched: ReadonlySet<string>; // pairId đã ghép
  picked: string | null; // key ô đang chọn
  mistakes: number;
}
export const initialMatch = (): MatchState => ({ matched: new Set(), picked: null, mistakes: 0 });

export type MatchOutcome = "picked" | "unpicked" | "match" | "mismatch" | "ignored";

/** Chạm ô `key`: chọn, bỏ chọn, ghép đúng hoặc sai. Ô đã ghép thì bỏ qua. Sai: lượt chọn được xóa, tính một lỗi. */
export function tapTile(board: readonly MatchTile[], state: MatchState, key: string): { state: MatchState; outcome: MatchOutcome; other?: string } {
  const tile = board.find((t) => t.key === key);
  if (!tile || state.matched.has(tile.pairId)) return { state, outcome: "ignored" };
  if (state.picked === null) return { state: { ...state, picked: key }, outcome: "picked" };
  if (state.picked === key) return { state: { ...state, picked: null }, outcome: "unpicked" };
  const first = board.find((t) => t.key === state.picked)!;
  if (first.side === tile.side) return { state: { ...state, picked: key }, outcome: "picked" }; // cùng phía: đổi ô chọn
  if (isMatch(first, tile)) {
    return { state: { ...state, matched: new Set(state.matched).add(tile.pairId), picked: null }, outcome: "match", other: first.key };
  }
  return { state: { ...state, picked: null, mistakes: state.mistakes + 1 }, outcome: "mismatch", other: first.key };
}

export const isBoardDone = (board: readonly MatchTile[], state: MatchState) => state.matched.size * 2 >= board.length;

// ---------- Phản xạ ----------

export interface ReflexQuestion {
  cardId: string;
  /** Chuỗi ruby của từ/kanji. */
  prompt: string;
  options: string[];
  correctIndex: number;
}

/** Một câu: đề là chữ Nhật, 4 đáp án nghĩa (1 đúng, 3 nhiễu cùng loại khác nghĩa). null nếu không đủ nhiễu. */
export function buildReflexQuestion(card: QuizCard, pool: readonly QuizCard[], rng: Rng, options = REFLEX_OPTIONS): ReflexQuestion | null {
  const correct = viLabel(card);
  if (!correct || !jpRuby(card)) return null;
  const seen = new Set([correct.toLowerCase()]);
  const wrong: string[] = [];
  for (const c of shuffle(pool, rng)) {
    if (c.id === card.id) continue;
    const l = viLabel(c);
    if (!l || seen.has(l.toLowerCase())) continue;
    seen.add(l.toLowerCase());
    wrong.push(l);
    if (wrong.length === options - 1) break;
  }
  if (wrong.length < options - 1) return null;
  const opts = shuffle([correct, ...wrong], rng);
  return { cardId: card.id, prompt: jpRuby(card), options: opts, correctIndex: opts.indexOf(correct) };
}

/** Bộ sinh câu vô hạn: duyệt thẻ đã trộn, hết một vòng thì trộn lại (không lặp thẻ liền nhau). */
export function createReflexDeck(source: Pick<GameSource, "cards" | "pool">, rng: Rng): () => ReflexQuestion {
  let order: QuizCard[] = [];
  let last: string | null = null;
  return () => {
    for (let guard = 0; guard < source.cards.length * 2 + 2; guard++) {
      if (order.length === 0) order = shuffle(source.cards, rng);
      const card = order.shift()!;
      if (card.id === last && source.cards.length > 1) continue;
      const q = buildReflexQuestion(card, source.pool, rng);
      if (q) {
        last = card.id;
        return q;
      }
    }
    throw new Error("cannot-build-question");
  };
}

export const formatTime = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 100) / 10);
  const m = Math.floor(s / 60);
  const r = (s - m * 60).toFixed(1);
  return m > 0 ? `${m}:${r.padStart(4, "0")}` : `${r}s`;
};
