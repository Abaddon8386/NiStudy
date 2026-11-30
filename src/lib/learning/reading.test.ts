import { describe, expect, it } from "vitest";
import { scoreReading } from "./reading";

const qs = [{ answer: 0 }, { answer: 2 }, { answer: 3 }];

describe("scoreReading", () => {
  it("đúng hết", () => {
    expect(scoreReading(qs, [0, 2, 3])).toEqual({ correct: 3, total: 3, perQuestion: [true, true, true] });
  });
  it("đúng một phần", () => {
    expect(scoreReading(qs, [0, 1, 3])).toEqual({ correct: 2, total: 3, perQuestion: [true, false, true] });
  });
  it("chưa trả lời hoặc thiếu phần tử tính là sai; đáp án 0 vẫn đúng", () => {
    expect(scoreReading(qs, [0, null])).toEqual({ correct: 1, total: 3, perQuestion: [true, false, false] });
  });
  it("không có câu hỏi", () => {
    expect(scoreReading([], [])).toEqual({ correct: 0, total: 0, perQuestion: [] });
  });
});
