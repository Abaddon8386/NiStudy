import { formatKanjiReadings } from "@/lib/domain/kanji-reading";
import type { QuizCard } from "@/lib/domain/quiz";
import type { SavedInput } from "@/lib/saved";

/** Tra một cụm furigana (`学生[がくせい]`) trong từ vựng và kanji đã published. Hàm thuần, chữ so sánh theo NFC. */

/** Thẻ trong chỉ mục tra từ: QuizCard kèm âm On/Kun (chỉ kanji). */
export interface LookupCard extends QuizCard {
  onReadings?: readonly string[];
  kunReadings?: readonly string[];
  /** Câu ví dụ (chỉ vocab): `ja` là markup furigana `漢字[かな]`. */
  example?: { ja: string; vi: string } | null;
}

export interface LookupIndex {
  /** Từ vựng theo chữ gốc (NFC); nhiều thẻ cùng chữ thì giữ cả danh sách. */
  vocab: Map<string, LookupCard[]>;
  /** Mọi vocab, để tìm từ có okurigana. */
  vocabAll: LookupCard[];
  /** Kanji theo chữ (NFC). */
  kanji: Map<string, LookupCard>;
}

export interface VocabHit {
  id: string;
  word: string;
  reading: string;
  meaning: string;
  level: string | null;
  example: { ja: string; vi: string } | null;
  save: SavedInput;
}

export interface KanjiHit {
  id: string;
  char: string;
  hanViet: string | null;
  /** Âm On/Kun gọn ("、" ngăn cách); rỗng nếu không có. */
  readings: string;
  meaning: string;
  level: string | null;
  save: SavedInput;
}

export interface LookupResult {
  base: string;
  reading: string;
  vocab: VocabHit | null;
  /** Từ có chữ này kèm okurigana (tối đa 3), không gồm vocab khớp chính xác. */
  related: VocabHit[];
  kanji: KanjiHit[];
}

const nfc = (s: string) => s.normalize("NFC");
/** Katakana -> hiragana để so cách đọc. */
const hira = (s: string) => nfc(s).replace(/[ァ-ヶ]/gu, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const isLevel = (l: string | null): l is "N5" | "N4" => l === "N5" || l === "N4";

export const RELATED_MAX = 3;

/** Âm On/Kun gọn như thẻ ôn: 4 âm đầu, "ひと(つ)", nối "、". */
export function compactKanjiReadings(on: readonly string[] = [], kun: readonly string[] = []): string {
  return formatKanjiReadings([...on, ...kun])
    .slice(0, 4)
    .map((r) => r.text)
    .join("、");
}

const KANA_ONLY = /^[぀-ゟ゠-ヿー]+$/u;

export function buildLookupIndex(pool: readonly LookupCard[]): LookupIndex {
  const vocab = new Map<string, LookupCard[]>();
  const vocabAll: LookupCard[] = [];
  const kanji = new Map<string, LookupCard>();
  for (const c of pool) {
    if (!c.text) continue;
    const key = nfc(c.text);
    if (c.kind === "vocab") {
      vocabAll.push(c);
      const list = vocab.get(key);
      if (list) list.push(c);
      else vocab.set(key, [c]);
    } else if (c.kind === "kanji" && !kanji.has(key)) {
      kanji.set(key, c);
    }
  }
  return { vocab, vocabAll, kanji };
}

function vocabHit(c: LookupCard, word: string, fallbackReading: string): VocabHit {
  const level = c.level;
  const reading = c.reading ? nfc(c.reading) : fallbackReading;
  return {
    id: c.id,
    word,
    reading,
    meaning: c.meaningVi ?? "",
    level,
    example: c.example?.ja ? { ja: c.example.ja, vi: c.example.vi } : null,
    save: { id: c.id, kind: "vocab", text: word, reading, hanViet: null, meaning: c.meaningVi ?? "", level: isLevel(level) ? level : null },
  };
}

/** Vocab có chữ gốc bắt đầu bằng `base` và ký tự ngay sau đó là kana (okurigana; phần sau có thể có kanji, như 食べ物). */
function findRelated(base: string, reading: string, trail: string, lead: string, index: LookupIndex, skipId: string | null): VocabHit[] {
  const t = hira(trail);
  const rt = hira(reading);
  const rows: { c: LookupCard; word: string; rest: string }[] = [];
  const seen = new Set<string>();
  // Từ ghép khớp ngữ cảnh: base nằm ở vị trí p >= 1 và `lead` (chữ ngay trước cụm trong câu) kết thúc bằng word.slice(0, p).
  // Phần sau base (rest) nếu không rỗng thì trail phải bắt đầu bằng rest, hoặc rest bắt đầu bằng trail không rỗng (đơn giản, không kiểm sâu hơn).
  const ctx: { c: LookupCard; word: string; p: number }[] = [];
  const L = nfc(lead);
  if (L) {
    for (const c of index.vocabAll) {
      const word = nfc(c.text ?? "");
      if (c.id === skipId || word.length <= base.length) continue;
      let best = -1;
      for (let p = word.indexOf(base, 1); p > 0; p = word.indexOf(base, p + 1)) {
        if (!L.endsWith(word.slice(0, p))) continue;
        const rest = hira(word.slice(p + base.length));
        if (rest && !(t.startsWith(rest) || (t && rest.startsWith(t)))) continue;
        best = Math.max(best, p);
      }
      if (best > 0) ctx.push({ c, word, p: best });
    }
    ctx.sort(
      (a, b) =>
        b.p - a.p ||
        (a.c.level === "N5" ? 0 : a.c.level === "N4" ? 1 : 2) - (b.c.level === "N5" ? 0 : b.c.level === "N4" ? 1 : 2) ||
        a.word.length - b.word.length ||
        (a.c.id < b.c.id ? -1 : 1),
    );
    for (const x of ctx) seen.add(x.c.id);
  }
  for (const c of index.vocabAll) {
    const word = nfc(c.text ?? "");
    if (!word.startsWith(base) || word.length === base.length || c.id === skipId || seen.has(c.id)) continue;
    const rest = word.slice(base.length);
    if (!KANA_ONLY.test(rest[0])) continue;
    seen.add(c.id);
    rows.push({ c, word, rest });
  }
  const rank = (r: { c: LookupCard; rest: string }) => [
    t && hira(r.rest)[0] === t[0] ? 0 : 1,
    r.c.reading && rt && hira(r.c.reading).startsWith(rt) ? 0 : 1,
    r.c.level === "N5" ? 0 : r.c.level === "N4" ? 1 : 2,
  ];
  rows.sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i];
    return a.word.length - b.word.length || (a.c.id < b.c.id ? -1 : 1);
  });
  const out = ctx.map((x) => vocabHit(x.c, x.word, ""));
  for (const r of rows) out.push(vocabHit(r.c, r.word, ""));
  return out.slice(0, RELATED_MAX);
}

export function lookupRuby(baseRaw: string, rtRaw: string, index: LookupIndex, trailRaw = "", leadRaw = ""): LookupResult {
  const base = nfc(baseRaw);
  const reading = nfc(rtRaw);

  let vocab: VocabHit | null = null;
  const cands = index.vocab.get(base);
  if (cands && cands.length > 0) {
    // Cùng chữ khác cách đọc: ưu tiên thẻ có cách đọc khớp furigana, không có thì thẻ đầu.
    const c = cands.find((x) => x.reading && hira(x.reading) === hira(reading)) ?? cands[0];
    vocab = vocabHit(c, base, reading);
  }
  const related = findRelated(base, reading, trailRaw, leadRaw, index, vocab?.id ?? null);

  const kanji: KanjiHit[] = [];
  const seen = new Set<string>();
  for (const ch of base) {
    if (seen.has(ch)) continue;
    seen.add(ch);
    const c = index.kanji.get(ch);
    if (!c) continue;
    const readings = compactKanjiReadings(c.onReadings, c.kunReadings);
    const hanViet = c.hanViet ? nfc(c.hanViet).toLocaleUpperCase("vi") : null;
    kanji.push({
      id: c.id,
      char: ch,
      hanViet,
      readings,
      meaning: c.meaningVi ?? "",
      level: c.level,
      save: {
        id: c.id,
        kind: "kanji",
        text: ch,
        reading: readings,
        hanViet,
        meaning: c.meaningVi ?? "",
        level: isLevel(c.level) ? c.level : null,
      },
    });
  }
  return { base, reading, vocab, related, kanji };
}
