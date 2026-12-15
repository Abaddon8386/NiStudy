import { describe, expect, it } from "vitest";
import { milestoneToCelebrate, parseCelebrated, streakAfterSession } from "./streak-milestones";

describe("mốc chuỗi ngày", () => {
  it("phiên đầu trong ngày cộng 1, đã học hôm nay thì giữ nguyên", () => {
    expect(streakAfterSession(6, false)).toBe(7);
    expect(streakAfterSession(7, true)).toBe(7);
    expect(streakAfterSession(0, false)).toBe(1);
  });
  it("chỉ ăn mừng đúng mốc, lần đầu", () => {
    expect(milestoneToCelebrate(7, [])).toBe(7);
    expect(milestoneToCelebrate(7, [3])).toBe(7);
    expect(milestoneToCelebrate(7, [3, 7])).toBeNull();
    expect(milestoneToCelebrate(8, [])).toBeNull();
    expect(milestoneToCelebrate(2, [])).toBeNull();
    for (const m of [3, 7, 14, 30, 50, 100, 200, 365]) expect(milestoneToCelebrate(m, [])).toBe(m);
  });
  it("đọc danh sách đã ăn mừng, bỏ dữ liệu hỏng", () => {
    expect(parseCelebrated(null)).toEqual([]);
    expect(parseCelebrated("[3,7]")).toEqual([3, 7]);
    expect(parseCelebrated("{x")).toEqual([]);
    expect(parseCelebrated('"7"')).toEqual([]);
    expect(parseCelebrated('[3,"a",99]')).toEqual([3]);
  });
});
