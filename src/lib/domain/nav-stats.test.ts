import { describe, expect, it } from "vitest";
import type { DashboardData } from "./dashboard-view";
import { dueBadgeText, navStatsFrom, newRingFraction } from "./nav-stats";

const base: DashboardData = {
  dueCount: 12,
  newDoneToday: 3,
  newPerDay: 10,
  reviewLimit: 100,
  streak: 5,
  totalDays: 9,
  xpTotal: 400,
  xpToday: 30,
  medianSeconds: null,
  examDate: null,
  studiedToday: true,
  level: "N5",
  studyDays: null,
};

describe("navStatsFrom", () => {
  it("lấy đúng các trường", () => {
    expect(navStatsFrom(base)).toEqual({ due: 12, newDone: 3, newGoal: 10, streak: 5, xpToday: 30 });
  });
  it("chặn số đến hạn theo giới hạn ôn mỗi ngày", () => {
    expect(navStatsFrom({ ...base, dueCount: 250, reviewLimit: 100 }).due).toBe(100);
  });
  it("không âm", () => {
    const s = navStatsFrom({ ...base, dueCount: -1, newDoneToday: -2, streak: -1, xpToday: -5 });
    expect(s).toMatchObject({ due: 0, newDone: 0, streak: 0, xpToday: 0 });
  });
});

describe("dueBadgeText", () => {
  it("ẩn khi 0", () => expect(dueBadgeText(0)).toBeNull());
  it("hiện số", () => expect(dueBadgeText(12)).toBe("12"));
  it("99+ khi quá lớn", () => {
    expect(dueBadgeText(99)).toBe("99");
    expect(dueBadgeText(100)).toBe("99+");
  });
});

describe("newRingFraction", () => {
  it("ẩn khi chưa có mục tiêu", () => expect(newRingFraction(0, 0)).toBeNull());
  it("tính tỉ lệ", () => expect(newRingFraction(3, 10)).toBeCloseTo(0.3));
  it("kẹp ở 1", () => expect(newRingFraction(12, 10)).toBe(1));
});
