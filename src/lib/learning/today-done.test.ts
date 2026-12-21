import { describe, expect, it } from "vitest";
import { computeTodayDone, kindForSkill } from "./today-done";

const T = "2026-12-09";
const passages = [
  { id: "r1", kind: "reading" },
  { id: "l1", kind: "listening" },
];

describe("computeTodayDone", () => {
  it("quiz: chỉ tính lượt có study_date hôm nay", () => {
    expect(computeTodayDone(T, "nghe", [T], [], passages).quizDone).toBe(true);
    expect(computeTodayDone(T, "nghe", ["2026-12-08"], [], passages).quizDone).toBe(false);
    expect(computeTodayDone(T, "nghe", [], [], passages).quizDone).toBe(false);
  });

  it("nghe: cần lượt hôm nay của bài nghe; bài đọc hoặc ngày khác không tính", () => {
    expect(computeTodayDone(T, "nghe", [], [{ passage_id: "l1", study_date: T }], passages).skillDone).toBe(true);
    expect(computeTodayDone(T, "nghe", [], [{ passage_id: "r1", study_date: T }], passages).skillDone).toBe(false);
    expect(computeTodayDone(T, "nghe", [], [{ passage_id: "l1", study_date: "2026-12-08" }], passages).skillDone).toBe(false);
  });

  it("đọc: cần lượt hôm nay của bài đọc", () => {
    expect(computeTodayDone(T, "doc", [], [{ passage_id: "r1", study_date: T }], passages).skillDone).toBe(true);
    expect(computeTodayDone(T, "doc", [], [{ passage_id: "l1", study_date: T }], passages).skillDone).toBe(false);
  });

  it("ngữ pháp, nói, kaiwa: chỉ xong khi có dấu cục bộ hôm nay", () => {
    for (const s of ["ngu-phap", "noi", "kaiwa"] as const) {
      expect(kindForSkill(s)).toBeNull();
      expect(computeTodayDone(T, s, [T], [{ passage_id: "r1", study_date: T }], passages).skillDone).toBe(false);
      expect(computeTodayDone(T, s, [], [], passages, new Set([s])).skillDone).toBe(true);
    }
    expect(computeTodayDone(T, "noi", [], [], passages, new Set(["kaiwa"])).skillDone).toBe(false);
  });
});
