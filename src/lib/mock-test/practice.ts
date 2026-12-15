import { rngFromSeed } from "./rng";
import { grammarQuestions, passageSection, vocabQuestions } from "./build";
import { type MockLevel, type MockSection, type MockSource, type MockTest, type SectionId } from "./types";

/** Số câu của bài luyện phần yếu (từ vựng, ngữ pháp); đọc/nghe luyện 1 bài. */
export const PRACTICE_QUESTIONS = 10;

export const SECTION_TITLE: Record<SectionId, string> = {
  vocab: "Chữ và từ vựng",
  grammar: "Ngữ pháp",
  reading: "Đọc hiểu",
  listening: "Nghe",
};

/** Nhãn nút luyện: từ vựng/ngữ pháp theo số câu, đọc/nghe theo bài. */
export function practiceLabel(section: SectionId): string {
  return section === "vocab" || section === "grammar" ? `Luyện ${PRACTICE_QUESTIONS} câu phần yếu` : "Luyện 1 bài phần yếu";
}

/**
 * Bài luyện ngắn chỉ gồm một phần của thi thử, cùng nguồn và cùng cách dựng câu (seed mới, không trùng đề đã thi).
 * Thiếu nội dung thì ít câu hơn, có thể 0 câu (người gọi kiểm `sections[0].questions`).
 */
export function buildPracticeTest(level: MockLevel, seed: string, source: MockSource, section: SectionId): MockTest {
  const rng = rngFromSeed(`${seed}|${level}|luyen|${section}`);
  let sec: MockSection;
  if (section === "vocab") {
    const half = PRACTICE_QUESTIONS / 2;
    const questions = vocabQuestions(source.vocab, rng, { reading: half, meaning: half });
    sec = { id: section, title: SECTION_TITLE.vocab, questions, passages: [], target: PRACTICE_QUESTIONS, actual: questions.length, unit: "câu" };
  } else if (section === "grammar") {
    const questions = grammarQuestions(source.grammar, rng, PRACTICE_QUESTIONS);
    sec = { id: section, title: SECTION_TITLE.grammar, questions, passages: [], target: PRACTICE_QUESTIONS, actual: questions.length, unit: "câu" };
  } else {
    sec = passageSection(section, SECTION_TITLE[section], section === "reading" ? source.readings : source.listenings, rng, 1);
  }
  return { level, seed, sections: [sec] };
}
