import { afterEach, describe, expect, it, vi } from "vitest";
import { loadClozeDistractors, parseClozeDistractors, resetClozeDistractorsForTest } from "./cloze-distractors";

afterEach(() => {
  vi.unstubAllGlobals();
  resetClozeDistractorsForTest();
});

describe("parseClozeDistractors", () => {
  it("giữ giá trị null (câu bị bỏ)", () => {
    expect(parseClozeDistractors({ a: ["x", "y", "z"], b: null })).toEqual({ a: ["x", "y", "z"], b: null });
  });
  it("giữ mục đúng dạng 3 chuỗi, bỏ mục hỏng", () => {
    expect(parseClozeDistractors({ a: ["x", "y", "z"], b: ["x", "y"], c: ["x", "", "z"], d: "x", e: [1, 2, 3] })).toEqual({ a: ["x", "y", "z"] });
  });
  it("không phải object thì null", () => {
    expect(parseClozeDistractors(null)).toBeNull();
    expect(parseClozeDistractors([])).toBeNull();
    expect(parseClozeDistractors("x")).toBeNull();
  });
});

describe("loadClozeDistractors", () => {
  it("tải một lần và cache", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ a: ["x", "y", "z"] })));
    vi.stubGlobal("fetch", f);
    expect(await loadClozeDistractors()).toEqual({ a: ["x", "y", "z"] });
    expect(await loadClozeDistractors()).toEqual({ a: ["x", "y", "z"] });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("lỗi mạng hoặc HTTP lỗi thì null, không ném", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline"))));
    expect(await loadClozeDistractors()).toBeNull();
    resetClozeDistractorsForTest();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 404 })));
    expect(await loadClozeDistractors()).toBeNull();
  });
});
