import type { ClozeDistractors } from "@/lib/domain/quiz";
import type { GrammarExercise } from "@/lib/domain/queue";
import type { ReadingPassage } from "@/lib/learning/reading";

export type MockLevel = "N5" | "N4";
export type SectionId = "vocab" | "grammar" | "reading" | "listening";
export const SECTION_ORDER: readonly SectionId[] = ["vocab", "grammar", "reading", "listening"];

/** Thời gian làm bài: 40 phút. */
export const MOCK_DURATION_MS = 40 * 60 * 1000;
/** Số câu/bài mỗi phần (cùng cho N5 và N4). */
export const MOCK_TARGETS = { vocabReading: 4, vocabMeaning: 4, vocabContext: 4, grammar: 8, reading: 2, listening: 2 } as const;
export const LISTEN_MAX_PLAYS = 2;

export interface VocabInput {
  id: string;
  word: string;
  reading: string;
  meaningVi: string;
  /** Câu ví dụ dạng ruby `漢字[かな]`; thiếu thì không ra câu ngữ cảnh. */
  example?: string | null;
}
export interface GrammarInput {
  pointId: string;
  title: string;
  exercises: GrammarExercise[];
}
/** Nội dung đã published của một cấp, đầu vào của `buildMockTest`. */
export interface MockSource {
  vocab: VocabInput[];
  grammar: GrammarInput[];
  readings: ReadingPassage[];
  listenings: ReadingPassage[];
  /** Bộ từ nhiễu soạn sẵn cho câu ngữ cảnh (card_id -> 3 từ); thiếu/null = chọn ngẫu nhiên. Đổi nó đổi đề, xem `buildMockTestMatching`. */
  clozeDistractors?: ClozeDistractors | null;
}

export type MockQuestionKind = "vocab-reading" | "vocab-meaning" | "vocab-context" | "grammar-cloze" | "passage";

export interface MockQuestion {
  /** Ổn định theo nội dung (không theo thứ tự trộn): khóa của đáp án đã chọn. */
  id: string;
  section: SectionId;
  /** Mã bài đọc/bài nghe chứa câu này; phần khác là null. */
  groupId: string | null;
  kind: MockQuestionKind;
  /** Hướng dẫn tiếng Việt ngắn trên đề. */
  instruction: string;
  /** Chữ Nhật của đề; cloze và câu hỏi bài đọc ở dạng ruby `漢字[かな]`, cloze có chỗ trống `＿＿`. */
  stem: string;
  /** Chữ nhỏ dưới đề (cách đọc của từ ở câu hỏi nghĩa). */
  stemNote: string | null;
  /** Đã trộn thứ tự. */
  options: string[];
  optionsLang: "ja" | "vi";
  /** Chỉ số đáp án đúng SAU khi trộn. */
  correct: number;
  explain: string | null;
  /** Bản dịch tiếng Việt, chỉ hiện khi xem lại. */
  translation: string | null;
  /** Chỉ câu ngữ cảnh: chữ điền vào chỗ trống (kèm furigana) để tô vàng khi xem lại. */
  fill?: { word: string; markup: string };
}

export interface MockSection {
  id: SectionId;
  title: string;
  questions: MockQuestion[];
  passages: ReadingPassage[];
  /** Mục tiêu và số thực có (câu cho từ vựng/ngữ pháp, bài cho đọc/nghe). */
  target: number;
  actual: number;
  unit: "câu" | "bài";
}

export interface MockTest {
  level: MockLevel;
  seed: string;
  sections: MockSection[];
}

export type Answers = Record<string, number>;
