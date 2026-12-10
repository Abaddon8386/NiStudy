import { describe, expect, it } from "vitest";
import { burstRays, isCelebrationScore } from "./geometry";

describe("burstRays", () => {
  it("toả đều n tia, tia đầu chĩa lên", () => {
    const r = burstRays(100, 100, 4, 10, 50);
    expect(r).toHaveLength(4);
    expect(r[0]).toEqual({ x1: 100, y1: 90, x2: 100, y2: 50 });
    expect(r[1]).toEqual({ x1: 110, y1: 100, x2: 150, y2: 100 });
    expect(r[2].y2).toBe(150);
  });
});

describe("isCelebrationScore", () => {
  it("từ 8/10 trở lên mới bắn pháo hoa", () => {
    expect(isCelebrationScore(8, 10)).toBe(true);
    expect(isCelebrationScore(10, 10)).toBe(true);
    expect(isCelebrationScore(7, 10)).toBe(false);
    expect(isCelebrationScore(0, 0)).toBe(false);
    expect(isCelebrationScore(4, 5)).toBe(true);
  });
});
