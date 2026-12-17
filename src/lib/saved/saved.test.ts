import { describe, expect, it } from "vitest";
import type { StorageLike } from "@/lib/mock-test/storage";
import type { SessionCard } from "@/lib/domain/queue";
import { SAVED_MAX, addSaved, isSaved, loadSaved, parseSaved, removeSaved, savedKey, toggleSaved, type SavedInput } from "./saved";
import { savedFromCard } from "./from-card";

function fakeStorage(): StorageLike & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}
const input = (id: string, over: Partial<SavedInput> = {}): SavedInput => ({
  id,
  kind: "vocab",
  text: "学校",
  reading: "がっこう",
  hanViet: null,
  meaning: "trường học",
  level: "N5",
  ...over,
});

describe("loadSaved", () => {
  it("chưa có gì, chưa biết người dùng, hoặc không có storage thì rỗng", () => {
    const s = fakeStorage();
    expect(loadSaved(s, "u")).toEqual([]);
    expect(loadSaved(s, null)).toEqual([]);
    expect(loadSaved(null, "u")).toEqual([]);
  });
  it("JSON hỏng hoặc không phải mảng thì rỗng", () => {
    const s = fakeStorage();
    s.setItem(savedKey("u"), "{hỏng");
    expect(loadSaved(s, "u")).toEqual([]);
    s.setItem(savedKey("u"), '{"a":1}');
    expect(loadSaved(s, "u")).toEqual([]);
  });
  it("bỏ từng mục hỏng, trùng id; giữ mục tốt, mới nhất trước", () => {
    const s = fakeStorage();
    const good = (id: string, t: number) => ({ id, kind: "kanji", text: "日", reading: "ニチ", hanViet: "NHẬT", meaning: "ngày", level: "N5", savedAt: t });
    s.setItem(
      savedKey("u"),
      JSON.stringify([good("a", 1), null, 5, { id: "x" }, { ...good("b", 2), kind: "grammar" }, { ...good("c", 3), savedAt: "z" }, good("a", 9), good("d", 7)]),
    );
    expect(loadSaved(s, "u").map((i) => i.id)).toEqual(["d", "a"]);
  });
  it("trường tùy chọn sai kiểu được chuẩn hóa", () => {
    expect(parseSaved({ id: "a", kind: "vocab", text: "x", reading: 1, hanViet: "", meaning: null, level: "N1", savedAt: 1 })).toEqual({
      id: "a", kind: "vocab", text: "x", reading: "", hanViet: null, meaning: "", level: null, savedAt: 1,
    });
  });
});

describe("toggleSaved / removeSaved", () => {
  it("lưu rồi bỏ lưu; tách theo người dùng", () => {
    const s = fakeStorage();
    let l = toggleSaved(s, "u", input("vocab:1"), 10);
    expect(isSaved(l, "vocab:1")).toBe(true);
    expect(loadSaved(s, "u")).toHaveLength(1);
    expect(loadSaved(s, "khac")).toEqual([]);
    l = toggleSaved(s, "u", input("vocab:1"), 20);
    expect(l).toEqual([]);
    expect(loadSaved(s, "u")).toEqual([]);
  });
  it("mới nhất đứng đầu", () => {
    const s = fakeStorage();
    toggleSaved(s, "u", input("vocab:1"), 10);
    toggleSaved(s, "u", input("vocab:2"), 20);
    expect(loadSaved(s, "u").map((i) => i.id)).toEqual(["vocab:2", "vocab:1"]);
  });
  it("chưa biết người dùng thì không ghi", () => {
    const s = fakeStorage();
    expect(toggleSaved(s, null, input("vocab:1"))).toEqual([]);
    expect(removeSaved(s, null, "vocab:1")).toEqual([]);
    expect(s.m.size).toBe(0);
  });
  it("removeSaved gỡ đúng mục", () => {
    const s = fakeStorage();
    toggleSaved(s, "u", input("vocab:1"), 1);
    toggleSaved(s, "u", input("vocab:2"), 2);
    expect(removeSaved(s, "u", "vocab:1").map((i) => i.id)).toEqual(["vocab:2"]);
    expect(loadSaved(s, "u").map((i) => i.id)).toEqual(["vocab:2"]);
  });
  it("storage ném lỗi khi ghi thì không làm hỏng", () => {
    const s: StorageLike = { getItem: () => null, setItem: () => { throw new Error("đầy"); }, removeItem: () => {} };
    expect(() => toggleSaved(s, "u", input("vocab:1"))).not.toThrow();
  });
});

describe("addSaved", () => {
  it("đã có thì giữ nguyên", () => {
    const l = addSaved([], input("a"), 1);
    expect(addSaved(l, input("a"), 99)).toEqual(l);
  });
  it(`trần ${SAVED_MAX}: bỏ mục cũ nhất`, () => {
    let l = addSaved([], input("m0"), 1);
    for (let i = 1; i < SAVED_MAX; i++) l = addSaved(l, input(`m${i}`), i + 1);
    expect(l).toHaveLength(SAVED_MAX);
    l = addSaved(l, input("moi"), 10_000);
    expect(l).toHaveLength(SAVED_MAX);
    expect(l[0].id).toBe("moi");
    expect(l.some((i) => i.id === "m0")).toBe(false);
    expect(l.some((i) => i.id === "m1")).toBe(true);
  });
});

describe("savedFromCard", () => {
  const base = { state: null, isNew: false };
  it("vocab", () => {
    const c = { ...base, card: { id: "vocab:1", kind: "vocab", level: "N4" }, details: { word: "学校", reading: "がっこう", meaning_vi: "trường" } } as unknown as SessionCard;
    expect(savedFromCard(c)).toEqual({ id: "vocab:1", kind: "vocab", text: "学校", reading: "がっこう", hanViet: null, meaning: "trường", level: "N4" });
  });
  it("kanji: Hán Việt và âm gọn", () => {
    const c = {
      ...base,
      card: { id: "kanji:日", kind: "kanji", level: "N5" },
      details: { kanji: "日", han_viet_main: "Nhật", meaning_vi: "ngày", on_readings: ["ニチ"], kun_readings: ["ひ"], examples: [] },
    } as unknown as SessionCard;
    const r = savedFromCard(c)!;
    expect(r).toMatchObject({ kind: "kanji", text: "日", hanViet: "Nhật", meaning: "ngày", level: "N5" });
    expect(r.reading).toContain("ニチ");
    expect(r.reading).toContain("ひ");
  });
  it("kana, ngữ pháp, thiếu chi tiết thì không lưu được", () => {
    const k = { ...base, card: { id: "kana:a", kind: "kana", level: null }, details: { kana: "あ" } } as unknown as SessionCard;
    const g = { ...base, card: { id: "g:1", kind: "grammar", level: "N5" }, details: { title: "x" } } as unknown as SessionCard;
    const n = { ...base, card: { id: "vocab:2", kind: "vocab", level: "N5" }, details: null } as unknown as SessionCard;
    expect(savedFromCard(k)).toBeNull();
    expect(savedFromCard(g)).toBeNull();
    expect(savedFromCard(n)).toBeNull();
  });
});
