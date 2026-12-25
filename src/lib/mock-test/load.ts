import { listGrammarExercises } from "@/lib/learning/grammar";
import { listReadingPassages } from "@/lib/learning/reading";
import { loadClozeDistractors } from "@/lib/learning/cloze-distractors";
import { loadQuizData } from "@/lib/learning/quiz";
import type { MockLevel, MockSource } from "./types";

/** Tải nội dung đã published của một cấp cho thi thử. Ném Error khi mất mạng hoặc truy vấn lỗi. */
export async function loadMockSource(level: MockLevel): Promise<MockSource> {
  const [quiz, grammar, readings, listenings, clozeDistractors] = await Promise.all([
    loadQuizData(),
    listGrammarExercises(level),
    listReadingPassages(level, "reading"),
    listReadingPassages(level, "listening"),
    loadClozeDistractors(),
  ]);
  if (!quiz.ok) throw new Error("offline");
  const vocab = quiz.data.pool
    .filter((c) => c.kind === "vocab" && c.level === level)
    .map((c) => ({ id: c.id, word: c.text ?? "", reading: c.reading ?? "", meaningVi: c.meaningVi ?? "", example: c.example?.ja ?? null }));
  return { vocab, grammar, readings, listenings, clozeDistractors };
}
