import { describe, expect, it } from "vitest";
import { LOADER_TIPS, nextTipIndex } from "./loader-tips";

describe("nextTipIndex", () => {
  it("quay vòng qua hết danh sách", () => {
    const seen = new Set<number>();
    let i = 0;
    for (let n = 0; n < LOADER_TIPS.length; n++) {
      seen.add(i);
      i = nextTipIndex(i);
    }
    expect(seen.size).toBe(LOADER_TIPS.length);
    expect(i).toBe(0);
  });
  it("giá trị lạ không văng ra ngoài danh sách", () => {
    expect(nextTipIndex(-5, 3)).toBeGreaterThanOrEqual(0);
    expect(nextTipIndex(-5, 3)).toBeLessThan(3);
    expect(nextTipIndex(Number.NaN, 3)).toBe(0);
    expect(nextTipIndex(1, 0)).toBe(0);
  });
});

describe("LOADER_TIPS", () => {
  it("12 mẹo, âm Hán Việt viết HOA, không trùng chữ Nhật", () => {
    expect(LOADER_TIPS).toHaveLength(12);
    for (const t of LOADER_TIPS) expect(t.hv).toBe(t.hv.toUpperCase());
    expect(new Set(LOADER_TIPS.map((t) => t.ja)).size).toBe(12);
  });
});
