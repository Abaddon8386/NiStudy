import { buildCloze, type ClozeDistractors, type QuizCard } from "@/lib/domain/quiz";
import { splitCloze } from "@/components/grammar/pick-exercise";
import type { ReadingPassage } from "@/lib/learning/reading";
import { rngFromSeed, shuffle, type Rng } from "./rng";
import { signatureMatches } from "./signature";
import {
  MOCK_TARGETS,
  type GrammarInput,
  type MockLevel,
  type MockQuestion,
  type MockSection,
  type MockSource,
  type MockTest,
  type VocabInput,
} from "./types";

const OPTION_COUNT = 4;
const KANJI = /[㐀-䶿一-鿿々]/u;

const nfc = (s: string | null | undefined) => (s ?? "").normalize("NFC").trim();
const keyOf = (s: string) => nfc(s).toLowerCase();
/** "chữ (cách đọc)"; bỏ ngoặc khi thiếu cách đọc hoặc trùng chữ. */
export const withReading = (text: string | null | undefined, reading: string | null | undefined) =>
  reading && keyOf(reading) !== keyOf(text ?? "") ? `${text ?? ""} (${reading})` : (text ?? "");
const byId = <T extends { id: string }>(a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Bỏ trùng theo chuỗi đã chuẩn hóa NFC, giữ thứ tự và bản NFC. */
function uniqueNfc(list: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of list) {
    const t = nfc(s);
    if (!t || seen.has(keyOf(t))) continue;
    seen.add(keyOf(t));
    out.push(t);
  }
  return out;
}

/**
 * Ghép đáp án đúng với nhiễu, trộn, trả chỉ số đáp án đúng sau khi trộn.
 * Nhiễu trùng đáp án đúng (sau NFC) hoặc trùng nhau bị loại; thiếu `min` lựa chọn thì null.
 * Đáp án đúng luôn có mặt đúng một lần.
 */
export function makeOptions(correct: string, distractors: readonly string[], rng: Rng, min = OPTION_COUNT) {
  const right = nfc(correct);
  if (!right) return null;
  const others = uniqueNfc(distractors).filter((d) => keyOf(d) !== keyOf(right));
  const picked = others.slice(0, OPTION_COUNT - 1);
  if (picked.length + 1 < min) return null;
  const options = shuffle([right, ...picked], rng);
  return { options, correct: options.indexOf(right) };
}

export function vocabQuestions(
  vocab: VocabInput[],
  rng: Rng,
  targets: { reading: number; meaning: number; context?: number } = {
    reading: MOCK_TARGETS.vocabReading,
    meaning: MOCK_TARGETS.vocabMeaning,
    context: MOCK_TARGETS.vocabContext,
  },
  curated?: ClozeDistractors | null,
): MockQuestion[] {
  const sorted = vocab
    .map((v) => ({ id: v.id, word: nfc(v.word), reading: nfc(v.reading), meaningVi: nfc(v.meaningVi), example: nfc(v.example) }))
    .filter((v) => v.id && v.word && v.reading && v.meaningVi)
    .sort(byId);
  const allReadings = uniqueNfc(sorted.map((v) => v.reading));
  const allMeanings = uniqueNfc(sorted.map((v) => v.meaningVi));
  const usedWords = new Set<string>();
  const used = new Set<string>();
  const readingQs: MockQuestion[] = [];
  const meaningQs: MockQuestion[] = [];
  const contextQs: MockQuestion[] = [];

  // Từ hợp ngữ cảnh (文脈規定): làm trước vì cần câu ví dụ dùng được; dùng chung logic với trắc nghiệm.
  // Không hiện bản dịch (đây là đề thi). Thiếu câu thì phần nghĩa bù để phần vẫn đủ số câu.
  const contextTarget = targets.context ?? 0;
  if (contextTarget > 0) {
    const pool: QuizCard[] = sorted.map((v) => ({
      id: v.id,
      kind: "vocab",
      level: "mock",
      text: v.word,
      reading: v.reading,
      meaningVi: v.meaningVi,
      hanViet: null,
      example: v.example ? { ja: v.example, vi: "" } : null,
    }));
    for (const card of shuffle(pool, rng)) {
      if (contextQs.length >= contextTarget) break;
      if (!card.example || usedWords.has(keyOf(card.text ?? ""))) continue;
      const q = buildCloze(card, pool, rng, false, curated);
      if (!q?.cloze) continue;
      usedWords.add(keyOf(card.text ?? ""));
      used.add(card.id);
      contextQs.push({
        id: `v-c:${card.id}`,
        section: "vocab",
        groupId: null,
        kind: "vocab-context",
        instruction: "Chọn từ hợp với chỗ trống.",
        stem: q.prompt,
        stemNote: null,
        options: q.options,
        optionsLang: "ja",
        correct: q.correctIndex,
        explain: `Từ cần điền: ${withReading(card.text, card.reading)} nghĩa là ${card.meaningVi}.`,
        translation: null,
        fill: { word: q.cloze.word, markup: q.cloze.slotMarkup ?? q.cloze.word },
      });
    }
  }

  // Cách đọc của từ có kanji: nhiễu là cách đọc của từ khác, ưu tiên cùng độ dài và cùng ký tự đầu.
  const withKanji = shuffle(
    sorted.filter((v) => KANJI.test(v.word) && keyOf(v.word) !== keyOf(v.reading)),
    rng,
  );
  for (const v of withKanji) {
    if (readingQs.length >= targets.reading) break;
    if (usedWords.has(keyOf(v.word))) continue;
    const pool = shuffle(allReadings, rng).filter((r) => keyOf(r) !== keyOf(v.reading));
    const score = (r: string) => (r.length === v.reading.length ? 2 : 0) + (r[0] === v.reading[0] ? 1 : 0);
    const ranked = pool.slice().sort((a, b) => score(b) - score(a));
    const o = makeOptions(v.reading, ranked, rng);
    if (!o) continue;
    usedWords.add(keyOf(v.word));
    used.add(v.id);
    readingQs.push({
      id: `v-r:${v.id}`,
      section: "vocab",
      groupId: null,
      kind: "vocab-reading",
      instruction: "Chọn cách đọc đúng của từ.",
      stem: v.word,
      stemNote: null,
      options: o.options,
      optionsLang: "ja",
      correct: o.correct,
      explain: `${v.word} đọc là ${v.reading}, nghĩa là ${v.meaningVi}.`,
      translation: null,
    });
  }

  // Nghĩa của từ: hỏi từ kèm cách đọc, chọn nghĩa tiếng Việt.
  const meaningTarget = targets.meaning + Math.max(0, contextTarget - contextQs.length) + Math.max(0, targets.reading - readingQs.length);
  for (const v of shuffle(sorted, rng)) {
    if (meaningQs.length >= meaningTarget) break;
    if (used.has(v.id) || usedWords.has(keyOf(v.word))) continue;
    const pool = shuffle(allMeanings, rng).filter((m) => keyOf(m) !== keyOf(v.meaningVi));
    const o = makeOptions(v.meaningVi, pool, rng);
    if (!o) continue;
    usedWords.add(keyOf(v.word));
    used.add(v.id);
    meaningQs.push({
      id: `v-m:${v.id}`,
      section: "vocab",
      groupId: null,
      kind: "vocab-meaning",
      instruction: "Chọn nghĩa đúng của từ.",
      stem: v.word,
      stemNote: keyOf(v.reading) === keyOf(v.word) ? null : v.reading,
      options: o.options,
      optionsLang: "vi",
      correct: o.correct,
      explain: `${withReading(v.word, v.reading)} nghĩa là ${v.meaningVi}.`,
      translation: null,
    });
  }
  // Thứ tự như đề thật: cách đọc, nghĩa, rồi ngữ cảnh.
  return [...readingQs, ...meaningQs, ...contextQs];
}

export function grammarQuestions(points: GrammarInput[], rng: Rng, limit: number = MOCK_TARGETS.grammar): MockQuestion[] {
  const sorted = points.slice().sort((a, b) => (a.pointId < b.pointId ? -1 : a.pointId > b.pointId ? 1 : 0));
  const out: MockQuestion[] = [];
  for (const p of shuffle(sorted, rng)) {
    if (out.length >= limit) break;
    const order = shuffle(
      (p.exercises ?? []).map((e, i) => ({ e, i })),
      rng,
    );
    for (const { e, i } of order) {
      const answer = nfc(e.answer);
      if (e.type !== "cloze" || !answer || !splitCloze(e.prompt_ja)) continue;
      const others = shuffle(
        (e.choices ?? []).filter((c) => keyOf(c) !== keyOf(answer)),
        rng,
      );
      const o = makeOptions(answer, others, rng, 2);
      if (!o) continue;
      out.push({
        id: `g:${p.pointId}:${i}`,
        section: "grammar",
        groupId: null,
        kind: "grammar-cloze",
        instruction: "Chọn từ điền vào chỗ trống.",
        stem: e.prompt_ja,
        stemNote: null,
        options: o.options,
        optionsLang: "ja",
        correct: o.correct,
        explain: `Điểm ngữ pháp: ${p.title}.`,
        translation: nfc(e.vi) || null,
      });
      break; // mỗi điểm ngữ pháp tối đa một câu
    }
  }
  return out;
}

export function passageSection(
  id: "reading" | "listening",
  title: string,
  list: ReadingPassage[],
  rng: Rng,
  target: number = id === "reading" ? MOCK_TARGETS.reading : MOCK_TARGETS.listening,
): MockSection {
  const sorted = list.slice().sort((a, b) => a.sort - b.sort || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const passages: ReadingPassage[] = [];
  const questions: MockQuestion[] = [];
  for (const p of shuffle(sorted, rng)) {
    if (passages.length >= target) break;
    const qs: MockQuestion[] = [];
    (p.questions ?? []).forEach((q, qi) => {
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.choices.length) return;
      const o = makeOptions(q.choices[q.answer], shuffle(q.choices, rng), rng, 2);
      if (!o) return;
      qs.push({
        id: `p:${p.id}:${qi}`,
        section: id,
        groupId: p.id,
        kind: "passage",
        instruction: id === "reading" ? "Đọc đoạn văn và chọn đáp án đúng." : "Nghe hội thoại và chọn đáp án đúng.",
        stem: q.prompt_ruby || q.prompt_ja,
        stemNote: null,
        options: o.options,
        optionsLang: "ja",
        correct: o.correct,
        explain: nfc(q.explain_vi) || null,
        translation: nfc(q.prompt_vi) || null,
      });
    });
    if (qs.length === 0) continue;
    passages.push(p);
    questions.push(...qs);
  }
  return { id, title, questions, passages, target, actual: passages.length, unit: "bài" };
}

/** Dựng đề thi thử theo seed: cùng nguồn và cùng seed thì luôn ra cùng đề. Thiếu nội dung thì phần đó ít hơn, không lỗi. */
export function buildMockTest(level: MockLevel, seed: string, source: MockSource): MockTest {
  const sub = (name: string) => rngFromSeed(`${seed}|${level}|${name}`);
  const vocab = vocabQuestions(source.vocab, sub("vocab"), undefined, source.clozeDistractors);
  const grammar = grammarQuestions(source.grammar, sub("grammar"));
  const sections: MockSection[] = [
    {
      id: "vocab",
      title: "Chữ và từ vựng",
      questions: vocab,
      passages: [],
      target: MOCK_TARGETS.vocabReading + MOCK_TARGETS.vocabMeaning + MOCK_TARGETS.vocabContext,
      actual: vocab.length,
      unit: "câu",
    },
    {
      id: "grammar",
      title: "Ngữ pháp",
      questions: grammar,
      passages: [],
      target: MOCK_TARGETS.grammar,
      actual: grammar.length,
      unit: "câu",
    },
    passageSection("reading", "Đọc hiểu", source.readings, sub("reading")),
    passageSection("listening", "Nghe", source.listenings, sub("listening")),
  ];
  return { level, seed, sections };
}

/**
 * Dựng lại đề đã lưu khi mở lại / xem lại. Bộ nhiễu soạn sẵn có thể có hoặc không tùy lần tải (mất mạng, tệp đổi),
 * nên thử có bộ rồi không bộ; đề nào khớp chữ ký `sig` thì dùng. Không khớp cả hai thì `matched = false`
 * và trả đề dựng với nguồn hiện tại. Đề đã bắt đầu với bộ mà lúc mở lại không tải được bộ thì không dựng lại được (không khớp).
 */
export function buildMockTestMatching(level: MockLevel, seed: string, source: MockSource, sig: string | undefined) {
  const first = buildMockTest(level, seed, source);
  if (signatureMatches(sig, first) || !source.clozeDistractors) return { test: first, matched: signatureMatches(sig, first) };
  const plain = buildMockTest(level, seed, { ...source, clozeDistractors: null });
  return signatureMatches(sig, plain) ? { test: plain, matched: true } : { test: first, matched: false };
}

/** Mọi câu theo thứ tự làm bài. */
export function allQuestions(test: MockTest): MockQuestion[] {
  return test.sections.flatMap((s) => s.questions);
}

/** Các phần có ít nội dung hơn mục tiêu, để báo rõ trên màn bắt đầu. */
export function shortfalls(test: MockTest) {
  return test.sections
    .filter((s) => s.actual < s.target)
    .map((s) => ({ id: s.id, title: s.title, target: s.target, actual: s.actual, unit: s.unit }));
}
