import { describe, expect, it } from "vitest";
import { chunk, rowsToExamples } from "./examples";

describe("chunk", () => {
  it("chia lô tối đa size", () => {
    const ids = Array.from({ length: 205 }, (_, i) => `v${i}`);
    expect(chunk(ids, 100).map((c) => c.length)).toEqual([100, 100, 5]);
    expect(chunk([], 100)).toEqual([]);
  });
});

describe("rowsToExamples", () => {
  it("bỏ dòng không có câu, vi thiếu thành chuỗi rỗng", () => {
    const m = rowsToExamples([
      { card_id: "a", example_ja: "私[わたし]です。", example_vi: "Tôi." },
      { card_id: "b", example_ja: null, example_vi: "x" },
      { card_id: "c", example_ja: "はい。", example_vi: null },
    ]);
    expect([...m.keys()]).toEqual(["a", "c"]);
    expect(m.get("c")).toEqual({ ja: "はい。", vi: "" });
  });
});
