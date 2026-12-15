import { allQuestions, scoreMockTest, type Answers, type MockTest } from "@/lib/mock-test";
import { mistakeFromMock, recordMistakes } from "@/lib/mistakes";

/** Sau khi nộp bài: ghi các câu đã chọn sai (không tính câu bỏ trống) vào danh sách ôn lại. */
export function recordMockMistakes(userId: string | null | undefined, test: MockTest, answers: Answers): void {
  const { outcomes } = scoreMockTest(test, answers);
  const passages = test.sections.flatMap((s) => s.passages);
  recordMistakes(
    userId,
    allQuestions(test).map((q) =>
      outcomes[q.id] === "wrong" ? mistakeFromMock(q, passages.find((p) => p.id === q.groupId)) : null,
    ),
  );
}
