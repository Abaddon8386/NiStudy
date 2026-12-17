import type { QuizCard } from "@/lib/domain/quiz";
import type { SavedInput } from "@/lib/saved";

/** Tra một cụm furigana (`学生[がくせい]`) trong từ vựng và kanji đã published. Hàm thuần, chữ so sánh theo NFC. */

export interface LookupIndex {
  /** Từ vựng theo chữ gốc (NFC); nhiều thẻ cùng chữ thì giữ cả danh sách. */
  vocab: Map<string, QuizCard[]>;
  /** Kanji theo chữ (NFC). */
  kanji: Map<string, QuizCard>;
}

export interface VocabHit {
  id: string;
  word: string;
  reading: string;
  meaning: string;
  level: string | null;
  save: SavedInput;
}

export interface KanjiHit {
  id: string;
  char: string;
  hanViet: string | null;
  meaning: string;
  level: string | null;
  save: SavedInput;
}

export interface LookupResult {
  base: string;
  reading: string;
  vocab: VocabHit | null;
  kanji: KanjiHit[];
}

const nfc = (s: string) => s.normalize("NFC");
/** Katakana -> hiragana để so cách đọc. */
const hira = (s: string) => nfc(s).replace(/[ァ-ヶ]/gu, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const isLevel = (l: string | null): l is "N5" | "N4" => l === "N5" || l === "N4";

export function buildLookupIndex(pool: readonly QuizCard[]): LookupIndex {
  const vocab = new Map<string, QuizCard[]>();
  const kanji = new Map<string, QuizCard>();
  for (const c of pool) {
    if (!c.text) continue;
    const key = nfc(c.text);
    if (c.kind === "vocab") {
      const list = vocab.get(key);
      if (list) list.push(c);
      else vocab.set(key, [c]);
    } else if (c.kind === "kanji" && !kanji.has(key)) {
      kanji.set(key, c);
    }
  }
  return { vocab, kanji };
}

export function lookupRuby(baseRaw: string, rtRaw: string, index: LookupIndex): LookupResult {
  const base = nfc(baseRaw);
  const reading = nfc(rtRaw);

  let vocab: VocabHit | null = null;
  const cands = index.vocab.get(base);
  if (cands && cands.length > 0) {
    // Cùng chữ khác cách đọc: ưu tiên thẻ có cách đọc khớp furigana, không có thì thẻ đầu.
    const c = cands.find((x) => x.reading && hira(x.reading) === hira(reading)) ?? cands[0];
    const level = c.level;
    vocab = {
      id: c.id,
      word: base,
      reading: c.reading ? nfc(c.reading) : reading,
      meaning: c.meaningVi ?? "",
      level,
      save: {
        id: c.id,
        kind: "vocab",
        text: base,
        reading: c.reading ? nfc(c.reading) : reading,
        hanViet: null,
        meaning: c.meaningVi ?? "",
        level: isLevel(level) ? level : null,
      },
    };
  }

  const kanji: KanjiHit[] = [];
  const seen = new Set<string>();
  for (const ch of base) {
    if (seen.has(ch)) continue;
    seen.add(ch);
    const c = index.kanji.get(ch);
    if (!c) continue;
    const hanViet = c.hanViet ? nfc(c.hanViet).toLocaleUpperCase("vi") : null;
    kanji.push({
      id: c.id,
      char: ch,
      hanViet,
      meaning: c.meaningVi ?? "",
      level: c.level,
      save: {
        id: c.id,
        kind: "kanji",
        text: ch,
        reading: "",
        hanViet,
        meaning: c.meaningVi ?? "",
        level: isLevel(c.level) ? c.level : null,
      },
    });
  }
  return { base, reading, vocab, kanji };
}
