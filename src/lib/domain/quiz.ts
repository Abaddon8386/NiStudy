/**
 * Trắc nghiệm (FR-19, FR-20): dựng câu hỏi từ thẻ đã học và đáp án nhiễu từ bộ thẻ cùng loại, cùng cấp.
 * Hàm thuần: dữ liệu và bộ sinh số ngẫu nhiên là tham số, không gọi mạng.
 */

import { CLOZE_OPTION_COUNT, clozeSentence, endingClass, findClozeSlot, fitsClozeSentence, isClozeCandidate } from "./cloze-core";

export { endingClass, findClozeSlot };

export const QUIZ_LENGTH = 10;
const OPTION_COUNT = CLOZE_OPTION_COUNT;

export type QuizKind = "vocab" | "kanji";
export type QuestionType = "vocab-meaning" | "vocab-word" | "vocab-cloze" | "kanji-hanviet" | "listen-meaning";
/** "read": trắc nghiệm đọc (mặc định); "listen": nghe cách đọc rồi chọn nghĩa (FR-C3), chỉ từ vựng. */
export type QuizMode = "read" | "listen";

/** Thẻ vocab/kanji đã ghép chi tiết; giá trị thiếu là null. */
export interface QuizCard {
  id: string;
  kind: QuizKind;
  level: string | null;
  /** vocab: `word`; kanji: chữ kanji. */
  text: string | null;
  /** vocab: cách đọc. */
  reading: string | null;
  /** vocab: `meaning_vi`. */
  meaningVi: string | null;
  /** kanji: `han_viet_main`. */
  hanViet: string | null;
  /** vocab: câu ví dụ (`ja` dạng `漢字[かな]`) và bản dịch; dùng cho dạng điền từ. */
  example?: { ja: string; vi: string } | null;
}

export interface QuizQuestion {
  cardId: string;
  type: QuestionType;
  /** Chữ hiển thị làm đề (kanji, từ, hoặc nghĩa). Dạng nghe: từ, chỉ hiện sau khi trả lời; âm thanh là `promptReading`. */
  prompt: string;
  /** Cách đọc nhỏ dưới đề (dạng từ → nghĩa); dạng nghe: văn bản để phát âm. */
  promptReading: string | null;
  promptIsJapanese: boolean;
  optionsAreJapanese: boolean;
  options: string[];
  correctIndex: number;
  /** Chỉ dạng điền từ: câu đầy đủ (có furigana), đáp án và bản dịch. `prompt` là câu có chỗ trống `＿＿`. */
  cloze?: { full: string; word: string; vi: string; slotMarkup?: string };
}

export type BuildQuizResult =
  | { ok: true; questions: QuizQuestion[] }
  | { ok: false; reason: "not-enough"; available: number };

export type Rng = () => number;

const clean = (s: string | null | undefined) => (s ?? "").normalize("NFC").trim();
const key = (s: string) => s.toLowerCase();

function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Giá trị hiển thị làm lựa chọn của thẻ theo dạng câu; null nếu thiếu. */
function optionValue(card: QuizCard, type: QuestionType): string | null {
  const v =
    type === "vocab-meaning" || type === "listen-meaning" ? card.meaningVi : type === "vocab-word" ? card.text : card.hanViet?.toUpperCase();
  const c = clean(v);
  return c === "" ? null : c;
}

function promptValue(card: QuizCard, type: QuestionType): string | null {
  const c = clean(type === "vocab-word" ? card.meaningVi : card.text);
  return c === "" ? null : c;
}

function clozeSlot(card: QuizCard, requireVi = true) {
  const ex = card.example;
  if (card.kind !== "vocab" || !ex || clean(card.text) === "" || (requireVi && clean(ex.vi) === "")) return null;
  return findClozeSlot(ex.ja, card.text ?? "");
}

function typesFor(card: QuizCard, mode: QuizMode): QuestionType[] {
  if (mode === "listen") return card.kind === "vocab" && clean(card.reading) !== "" ? ["listen-meaning"] : [];
  if (card.kind !== "vocab") return ["kanji-hanviet"];
  return clozeSlot(card) ? ["vocab-meaning", "vocab-word", "vocab-cloze"] : ["vocab-meaning", "vocab-word"];
}

/**
 * Bộ từ nhiễu soạn sẵn: card_id -> 3 từ (đã được người rà xác nhận chỉ một đáp án đúng),
 * hoặc `null` = câu này không phân biệt được đáp án nên BỎ (thẻ không dùng làm câu điền từ).
 */
export type ClozeDistractors = Readonly<Record<string, readonly string[] | null>>;

/** Bộ soạn sẵn dùng được cho câu này không: đủ số từ, khác nhau, khác đáp án, không nằm trong câu. */
function usableCurated(list: readonly string[] | null | undefined, word: string, sentencePlain: string): string[] | null {
  if (!Array.isArray(list) || list.length !== OPTION_COUNT - 1) return null;
  const out = list.map(clean);
  const keys = new Set([key(word), ...out.map(key)]);
  if (out.some((v) => v === "" || sentencePlain.includes(v)) || keys.size !== OPTION_COUNT) return null;
  return out;
}

/**
 * `requireVi = false`: thi thử không hiện bản dịch nên không cần `example.vi`.
 * `curated`: bộ nhiễu soạn sẵn; thẻ có bộ hợp lệ thì dùng đúng 3 từ đó, không thì chọn ngẫu nhiên cùng dạng đuôi.
 */
export function buildCloze(
  card: QuizCard,
  pool: readonly QuizCard[],
  rng: Rng,
  requireVi = true,
  curated?: ClozeDistractors | null,
): QuizQuestion | null {
  const slot = clozeSlot(card, requireVi);
  const word = clean(card.text);
  if (!slot || !card.example) return null;
  // Thẻ bị bỏ trong bộ soạn sẵn (giá trị null): không dùng làm câu điền từ.
  if (curated && curated[card.id] === null) return null;
  const { sentence, plain: sentencePlain } = clozeSentence(slot);
  const distractors: string[] = usableCurated(curated?.[card.id], word, sentencePlain) ?? [];
  if (distractors.length === 0) {
    const cls = endingClass(word);
    const seen = new Set([key(word)]);
    // Đồng âm với từ đích thì loại; từ đã nằm trong câu thì không làm nhiễu được.
    const candidates = shuffle(
      pool.filter((p) => p.kind === "vocab" && isClozeCandidate(card, p)),
      rng,
    );
    const same = candidates.filter((p) => endingClass(clean(p.text)) === cls);
    const rest = candidates.filter((p) => endingClass(clean(p.text)) !== cls);
    for (const c of [...same, ...rest]) {
      const v = clean(c.text);
      if (!fitsClozeSentence(v, sentencePlain) || seen.has(key(v))) continue;
      seen.add(key(v));
      distractors.push(v);
      if (distractors.length === OPTION_COUNT - 1) break;
    }
    if (distractors.length < OPTION_COUNT - 1) return null;
  }
  const options = shuffle([word, ...distractors], rng);
  return {
    cardId: card.id,
    type: "vocab-cloze",
    prompt: sentence,
    promptReading: null,
    promptIsJapanese: true,
    optionsAreJapanese: true,
    options,
    correctIndex: options.indexOf(word),
    cloze: { full: clean(card.example.ja), word, vi: clean(card.example.vi), slotMarkup: slot.slot },
  };
}

function buildQuestion(card: QuizCard, pool: readonly QuizCard[], rng: Rng, mode: QuizMode, curated?: ClozeDistractors | null): QuizQuestion | null {
  for (const type of shuffle(typesFor(card, mode), rng)) {
    if (type === "vocab-cloze") {
      const q = buildCloze(card, pool, rng, true, curated);
      if (q) return q;
      continue;
    }
    const correct = optionValue(card, type);
    const prompt = promptValue(card, type);
    if (correct === null || prompt === null) continue;

    const seen = new Set([key(correct)]);
    const distractors: string[] = [];
    // Dạng nghe: loại thẻ cùng cách đọc (đồng âm) vì nghe không phân biệt được.
    const candidates = pool.filter(
      (p) =>
        p.id !== card.id &&
        p.kind === card.kind &&
        p.level === card.level &&
        !(type === "listen-meaning" && clean(p.reading) === clean(card.reading)),
    );
    for (const c of shuffle(candidates, rng)) {
      const v = optionValue(c, type);
      if (v === null || seen.has(key(v))) continue;
      seen.add(key(v));
      distractors.push(v);
      if (distractors.length === OPTION_COUNT - 1) break;
    }
    if (distractors.length < OPTION_COUNT - 1) continue;

    const options = shuffle([correct, ...distractors], rng);
    return {
      cardId: card.id,
      type,
      prompt,
      promptReading: (type === "vocab-meaning" || type === "listen-meaning") && clean(card.reading) !== "" ? clean(card.reading) : null,
      promptIsJapanese: type !== "vocab-word",
      optionsAreJapanese: type === "vocab-word",
      options,
      correctIndex: options.indexOf(correct),
    };
  }
  return null;
}

/**
 * Dựng bài `QUIZ_LENGTH` câu từ thẻ đã học, mỗi thẻ tối đa một câu.
 * Không đủ câu hợp lệ thì trả số câu hiện tạo được (FR-19).
 */
export function buildQuiz(
  learned: readonly QuizCard[],
  pool: readonly QuizCard[],
  rng: Rng,
  mode: QuizMode = "read",
  curated?: ClozeDistractors | null,
): BuildQuizResult {
  const questions: QuizQuestion[] = [];
  const done = new Set<string>();
  for (const card of shuffle(learned, rng)) {
    if (done.has(card.id)) continue;
    done.add(card.id);
    const q = buildQuestion(card, pool, rng, mode, curated);
    if (q) questions.push(q);
    if (questions.length === QUIZ_LENGTH) return { ok: true, questions };
  }
  return { ok: false, reason: "not-enough", available: questions.length };
}

export interface QuizScore {
  correct: number;
  total: number;
  /** Câu sai theo thứ tự làm bài, kèm lựa chọn của người dùng (null nếu bỏ trống). */
  wrong: { question: QuizQuestion; chosen: number | null }[];
}

/** `answers[i]` là chỉ số lựa chọn của câu i (null: chưa trả lời, tính là sai). */
export function scoreQuiz(questions: readonly QuizQuestion[], answers: readonly (number | null)[]): QuizScore {
  const wrong: QuizScore["wrong"] = [];
  let correct = 0;
  questions.forEach((q, i) => {
    const a = answers[i] ?? null;
    if (a === q.correctIndex) correct++;
    else wrong.push({ question: q, chosen: a });
  });
  return { correct, total: questions.length, wrong };
}
