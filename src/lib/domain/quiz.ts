/**
 * Trắc nghiệm (FR-19, FR-20): dựng câu hỏi từ thẻ đã học và đáp án nhiễu từ bộ thẻ cùng loại, cùng cấp.
 * Hàm thuần: dữ liệu và bộ sinh số ngẫu nhiên là tham số, không gọi mạng.
 */

import { parseRuby, rubyToBase } from "@/ui/ruby-parse";

export const QUIZ_LENGTH = 10;
const OPTION_COUNT = 4;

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

const CLOZE_BLANK = "＿＿";

/**
 * Tìm `word` trong câu ví dụ để thay bằng chỗ trống. Chỉ khớp khi chữ xuất hiện đúng một lần
 * (bỏ khoảng trắng, bỏ phần `[...]`) và đầu/cuối khớp trọn ranh giới cụm furigana.
 * Trả `before`/`after` là phần markup trước/sau, `slot` là markup gốc của chính từ đích (giữ furigana); null nếu không dùng được.
 */
export function findClozeSlot(exampleJa: string, word: string): { before: string; after: string; slot: string } | null {
  const w = clean(word).replace(/\s+/gu, "");
  if (w === "") return null;
  const segs = parseRuby(clean(exampleJa));
  // Mỗi ký tự không phải khoảng trắng: thuộc đoạn nào, vị trí trong đoạn, có phải chữ gốc của ruby không.
  const chars: { ch: string; seg: number; pos: number }[] = [];
  segs.forEach((seg, si) => {
    if ("base" in seg) [...seg.base].forEach((ch, pos) => chars.push({ ch, seg: si, pos }));
    else [...seg.text].forEach((ch, pos) => (/\s/u.test(ch) ? null : chars.push({ ch, seg: si, pos })));
  });
  const plain = chars.map((c) => c.ch).join("");
  const at = plain.indexOf(w);
  if (at < 0 || plain.indexOf(w, at + 1) >= 0) return null;
  const wLen = [...w].length;
  const head = chars[[...plain.slice(0, at)].length];
  const tail = chars[[...plain.slice(0, at)].length + wLen - 1];
  if (!head || !tail) return null;
  const hs = segs[head.seg];
  const ts = segs[tail.seg];
  if ("base" in hs && head.pos !== 0) return null;
  if ("base" in ts && tail.pos !== [...ts.base].length - 1) return null;
  const render = (seg: (typeof segs)[number]) => ("base" in seg ? `${seg.base}[${seg.rt}]` : seg.text);
  let before = segs.slice(0, head.seg).map(render).join("");
  let after = segs.slice(tail.seg + 1).map(render).join("");
  if ("text" in hs) before += [...hs.text].slice(0, head.pos).join("");
  if ("text" in ts) after = [...ts.text].slice(tail.pos + 1).join("") + after;
  // Từ toàn kana có thể nằm giữa từ khác (いる trong はいる): phải đứng đầu cụm và cuối cụm.
  if (!/[㐀-䶿一-鿿豈-﫿々〆ヶ]/u.test(w)) {
    if (before !== "" && !/[\s、「（(]$/u.test(before)) return null;
    const rest = /^\S*/u.exec(after)?.[0] ?? "";
    if (rest !== "" && !/^[。？！、」）)]/u.test(rest) && !CLOZE_PARTICLES.some((p) => rest.startsWith(p))) return null;
  }
  let slot: string;
  if (head.seg === tail.seg) {
    slot = "text" in hs ? [...hs.text].slice(head.pos, tail.pos + 1).join("") : render(hs);
  } else {
    const first = "text" in hs ? [...hs.text].slice(head.pos).join("") : render(hs);
    const last = "text" in ts ? [...ts.text].slice(0, tail.pos + 1).join("") : render(ts);
    slot = first + segs.slice(head.seg + 1, tail.seg).map(render).join("") + last;
  }
  return { before, after, slot };
}

/** Trợ từ/đuôi thường đứng sát sau từ kana (kiểm ranh giới cụm). */
const CLOZE_PARTICLES = ["から", "まで", "でした", "です", "ました", "ます", "じゃ", "は", "が", "を", "に", "で", "と", "も", "の", "へ", "や", "か", "よ", "ね", "だ"];

/** Dạng đuôi của từ để chọn đáp án nhiễu cùng dạng ngữ pháp: い / đuôi hàng u / khác. */
export function endingClass(word: string): "i" | "u" | "other" {
  const last = [...clean(word)].pop() ?? "";
  if (last === "い") return "i";
  return "うくぐすつぬぶむる".includes(last) ? "u" : "other";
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

/** `requireVi = false`: thi thử không hiện bản dịch nên không cần `example.vi`. */
export function buildCloze(card: QuizCard, pool: readonly QuizCard[], rng: Rng, requireVi = true): QuizQuestion | null {
  const slot = clozeSlot(card, requireVi);
  const word = clean(card.text);
  if (!slot || !card.example) return null;
  const sentence = `${slot.before}${CLOZE_BLANK}${slot.after}`;
  const sentencePlain = rubyToBase(sentence);
  const cls = endingClass(word);
  const seen = new Set([key(word)]);
  const candidates = shuffle(
    pool.filter(
      (p) =>
        p.id !== card.id &&
        p.kind === "vocab" &&
        p.level === card.level &&
        // Đồng âm với từ đích thì loại; từ đã nằm trong câu thì không làm nhiễu được.
        !(clean(p.reading) !== "" && clean(p.reading) === clean(card.reading)),
    ),
    rng,
  );
  const same = candidates.filter((p) => endingClass(clean(p.text)) === cls);
  const rest = candidates.filter((p) => endingClass(clean(p.text)) !== cls);
  const distractors: string[] = [];
  for (const c of [...same, ...rest]) {
    const v = clean(c.text);
    if (v === "" || seen.has(key(v)) || sentencePlain.includes(v)) continue;
    seen.add(key(v));
    distractors.push(v);
    if (distractors.length === OPTION_COUNT - 1) break;
  }
  if (distractors.length < OPTION_COUNT - 1) return null;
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

function buildQuestion(card: QuizCard, pool: readonly QuizCard[], rng: Rng, mode: QuizMode): QuizQuestion | null {
  for (const type of shuffle(typesFor(card, mode), rng)) {
    if (type === "vocab-cloze") {
      const q = buildCloze(card, pool, rng);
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
): BuildQuizResult {
  const questions: QuizQuestion[] = [];
  const done = new Set<string>();
  for (const card of shuffle(learned, rng)) {
    if (done.has(card.id)) continue;
    done.add(card.id);
    const q = buildQuestion(card, pool, rng, mode);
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
