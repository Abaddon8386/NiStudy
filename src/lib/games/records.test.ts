import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gamesStorageKey, readRecords, recordKey, recordMatch, recordReflex } from "./records";

function fakeStorage() {
  const m = new Map<string, string>();
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
}

describe("kỷ lục Luyện từ", () => {
  let s: ReturnType<typeof fakeStorage>;
  beforeEach(() => {
    s = fakeStorage();
    vi.stubGlobal("localStorage", s);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("chưa có gì thì rỗng; JSON hỏng không làm hỏng", () => {
    expect(readRecords("u")).toEqual({ match: {}, reflex: {} });
    s.setItem(gamesStorageKey("u"), "{hỏng");
    expect(readRecords("u")).toEqual({ match: {}, reflex: {} });
  });
  it("ghép: lưu thời gian nhanh hơn, giữ kỷ lục cũ nếu chậm hơn", () => {
    expect(recordMatch("u", "N5:vocab", 30_000)).toEqual({ isBest: true, previous: null });
    expect(recordMatch("u", "N5:vocab", 40_000)).toEqual({ isBest: false, previous: 30_000 });
    expect(recordMatch("u", "N5:vocab", 20_000)).toEqual({ isBest: true, previous: 30_000 });
    expect(readRecords("u").match["N5:vocab"]).toBe(20_000);
  });
  it("phản xạ: lưu điểm cao hơn; điểm 0 không tính; tách theo người dùng", () => {
    expect(recordReflex("u", "N5:kanji", 0).isBest).toBe(false);
    expect(recordReflex("u", "N5:kanji", 7).isBest).toBe(true);
    expect(recordReflex("u", "N5:kanji", 5).isBest).toBe(false);
    expect(readRecords("u").reflex["N5:kanji"]).toBe(7);
    expect(readRecords("khac").reflex).toEqual({});
  });
  it("kỷ lục theo bài tách khỏi toàn cấp và vẫn đọc lại được", () => {
    expect(recordKey("N5", "vocab")).toBe("N5:vocab");
    expect(recordKey("N5", "vocab", "n5-3")).toBe("N5:vocab:n5-3");
    recordReflex("u", recordKey("N5", "vocab"), 9);
    recordReflex("u", recordKey("N5", "vocab", "n5-3"), 4);
    recordMatch("u", recordKey("N5", "vocab", "n5-3"), 15_000);
    const r = readRecords("u");
    expect(r.reflex).toEqual({ "N5:vocab": 9, "N5:vocab:n5-3": 4 });
    expect(r.match).toEqual({ "N5:vocab:n5-3": 15_000 });
  });
  it("chưa biết người dùng thì không ghi", () => {
    expect(recordMatch(null, "N5:vocab", 1000).isBest).toBe(true);
    expect(s.m.size).toBe(0);
  });
});
