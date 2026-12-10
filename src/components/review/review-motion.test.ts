import { describe, expect, it } from "vitest";
import type { SessionResult } from "@/lib/domain/session";
import { flyDirection, roadStops, streakMilestone, trailingStreak } from "./review-motion";

const r = (...ratings: (1 | 2 | 3 | 4)[]): SessionResult[] =>
  ratings.map((rating, i) => ({ cardId: `c${i}`, rating, isNew: false }));

describe("flyDirection", () => {
  it("Quên trái, Khó nhớ xuống, Nhớ phải, Dễ lên", () => {
    expect([1, 2, 3, 4].map((x) => flyDirection(x as 1 | 2 | 3 | 4))).toEqual(["left", "down", "right", "up"]);
  });
});

describe("trailingStreak / streakMilestone", () => {
  it("đếm Nhớ/Dễ liên tiếp từ cuối, dừng ở Quên/Khó nhớ", () => {
    expect(trailingStreak([])).toBe(0);
    expect(trailingStreak(r(3, 4, 1, 3, 4))).toBe(2);
    expect(trailingStreak(r(3, 2))).toBe(0);
    expect(trailingStreak(r(4, 4, 4))).toBe(3);
  });
  it("chỉ báo mốc ở bội số của 5", () => {
    expect(streakMilestone(r(3, 3, 3, 3))).toBeNull();
    expect(streakMilestone(r(3, 4, 3, 4, 3))).toBe(5);
    expect(streakMilestone(r(1, 3, 4, 3, 4, 3))).toBe(5);
    expect(streakMilestone(r(3, 3, 3, 3, 3, 3))).toBeNull();
    expect(streakMilestone(r(...Array<3>(10).fill(3)))).toBe(10);
    expect(streakMilestone(r(3, 3, 3, 3, 3, 2))).toBeNull();
  });
});

describe("roadStops", () => {
  it("một chấm mỗi thẻ khi ít thẻ, không có chấm ở hai đầu", () => {
    expect(roadStops(1)).toEqual([]);
    expect(roadStops(4)).toEqual([25, 50, 75]);
  });
  it("nhiều thẻ thì giãn bước, tối đa 12 chấm", () => {
    const s = roadStops(60);
    expect(s.length).toBeLessThanOrEqual(12);
    expect(s.every((p) => p > 0 && p < 100)).toBe(true);
  });
});
