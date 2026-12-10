import { describe, expect, it } from "vitest";
import { PASS_PCT, resultStamp } from "./stamp";

describe("resultStamp", () => {
  it("từ mốc trở lên là 合格", () => {
    expect(resultStamp(PASS_PCT)).toMatchObject({ glyph: "合格", pass: true });
    expect(resultStamp(100).pass).toBe(true);
  });
  it("dưới mốc là がんばれ, không phạt", () => {
    expect(resultStamp(PASS_PCT - 1)).toMatchObject({ glyph: "がんばれ", pass: false });
    expect(resultStamp(0).label).toContain(`${PASS_PCT}%`);
  });
});
