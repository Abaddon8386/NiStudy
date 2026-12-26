import type { GrammarExercise } from "@/lib/domain/queue";
import type { QuizQuestion } from "@/lib/domain/quiz";
import type { MockQuestion, SectionId } from "@/lib/mock-test/types";
import type { ReadingPassage } from "@/lib/learning/reading";
import type { MistakeInput } from "./mistakes";

const QUIZ_INSTRUCTION: Record<QuizQuestion["type"], string> = {
  "vocab-meaning": "Từ này nghĩa là gì?",
  "listen-meaning": "Từ này nghĩa là gì?",
  "vocab-word": "Nghĩa này là từ nào?",
  "vocab-cloze": "Chọn từ điền vào chỗ trống.",
  "kanji-hanviet": "Âm Hán Việt của chữ này?",
};

/** Câu nghe-chọn-nghĩa không dựng lại được nếu thiếu âm thanh (stem sẽ lộ chữ và cách đọc) nên bỏ (null). */
export function mistakeFromQuiz(q: QuizQuestion): MistakeInput | null {
  if (q.type === "listen-meaning") return null;
  return {
    id: `quiz:${q.cardId}:${q.type}`,
    source: "quiz",
    instruction: QUIZ_INSTRUCTION[q.type],
    stem: q.prompt,
    stemKind: q.cloze ? "cloze" : q.promptIsJapanese ? "ja" : "vi",
    // Dạng điền từ: bản dịch câu làm gợi ý nghĩa dưới câu hỏi.
    stemNote: q.cloze ? q.cloze.vi : q.promptReading,
    context: null,
    options: q.options,
    optionsLang: q.optionsAreJapanese ? "ja" : "vi",
    correct: q.correctIndex,
    explain: null,
    translation: null,
    ...(q.cloze ? { fill: q.cloze.slotMarkup ?? q.cloze.word } : {}),
    href: "/trac-nghiem",
    hrefLabel: "Làm trắc nghiệm",
  };
}

/** `choices` là thứ tự lựa chọn đang hiện cho người học (đã trộn). */
export function mistakeFromGrammar(pointId: string, index: number, ex: GrammarExercise, choices: readonly string[]): MistakeInput | null {
  const correct = choices.indexOf(ex.answer);
  if (correct < 0) return null;
  return {
    id: `grammar:${pointId}:${index}`,
    source: "grammar",
    instruction: "Chọn từ điền vào chỗ trống.",
    stem: ex.prompt_ja,
    stemKind: "cloze",
    stemNote: null,
    context: null,
    options: choices.slice(),
    optionsLang: "ja",
    correct,
    explain: null,
    translation: ex.vi || null,
    fill: ex.answer,
    href: `/ngu-phap/${pointId}`,
    hrefLabel: "Xem lại bài ngữ pháp",
  };
}

const MOCK_STUDY: Record<SectionId, { href: string; label: string }> = {
  vocab: { href: "/on-tap", label: "Ôn thẻ từ vựng" },
  grammar: { href: "/ngu-phap", label: "Học ngữ pháp" },
  reading: { href: "/doc", label: "Luyện đọc" },
  listening: { href: "/nghe", label: "Luyện nghe" },
};

function passageContext(p: ReadingPassage): string {
  return p.paragraphs
    .map((para) => para.map((s) => s.ruby || s.ja).join(""))
    .join("\n");
}

/**
 * Câu thi thử → mục ôn lại. Câu nghe không dựng lại được nếu thiếu âm thanh nên bỏ (null);
 * câu đọc kèm đoạn văn.
 */
export function mistakeFromMock(q: MockQuestion, passage?: ReadingPassage): MistakeInput | null {
  if (q.section === "listening") return null;
  if (q.section === "reading" && !passage) return null;
  const study = MOCK_STUDY[q.section];
  return {
    // `q.id` theo nội dung (v-r:/v-m:<thẻ>, g:<điểm>:<bài tập>, p:<bài>:<câu>), không theo seed: cùng câu ở nhiều đề chỉ một mục.
    id: `mock:${q.id}`,
    source: "mock",
    instruction: q.instruction,
    stem: q.stem,
    stemKind: q.kind === "grammar-cloze" || q.kind === "vocab-context" ? "cloze" : q.kind === "passage" ? "ruby" : "ja",
    stemNote: q.stemNote,
    context: q.section === "reading" && passage ? passageContext(passage) : null,
    options: q.options,
    optionsLang: q.optionsLang,
    correct: q.correct,
    explain: q.explain,
    translation: q.translation,
    ...(q.fill ? { fill: q.fill.markup } : {}),
    href: study.href,
    hrefLabel: study.label,
  };
}
