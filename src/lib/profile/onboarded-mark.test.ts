import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearOnboardedMark, hasOnboardedMark, ONBOARDED_MARK_PREFIX, setOnboardedMark } from "./onboarded-mark";

function fakeStorage() {
  const m = new Map<string, string>();
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

describe("onboarded-mark", () => {
  let s: ReturnType<typeof fakeStorage>;
  beforeEach(() => {
    s = fakeStorage();
    vi.stubGlobal("localStorage", s);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("khóa theo user id, chỉ chứa id", () => {
    setOnboardedMark("a");
    expect([...s.m.keys()]).toEqual([`${ONBOARDED_MARK_PREFIX}a`]);
    expect(hasOnboardedMark("a")).toBe(true);
    expect(hasOnboardedMark("b")).toBe(false);
  });

  it("xóa chỉ dấu của đúng user", () => {
    setOnboardedMark("a");
    setOnboardedMark("b");
    clearOnboardedMark("a");
    expect(hasOnboardedMark("a")).toBe(false);
    expect(hasOnboardedMark("b")).toBe(true);
  });

  it("giá trị lạ không tính là có dấu", () => {
    s.setItem(`${ONBOARDED_MARK_PREFIX}a`, "true");
    expect(hasOnboardedMark("a")).toBe(false);
  });

  it("localStorage ném lỗi: không văng, coi như không có dấu", () => {
    const boom = () => {
      throw new Error("denied");
    };
    vi.stubGlobal("localStorage", { getItem: boom, setItem: boom, removeItem: boom });
    expect(hasOnboardedMark("a")).toBe(false);
    expect(() => setOnboardedMark("a")).not.toThrow();
    expect(() => clearOnboardedMark("a")).not.toThrow();
  });

  it("không có localStorage (SSR): không văng", () => {
    vi.unstubAllGlobals();
    expect(hasOnboardedMark("a")).toBe(false);
    expect(() => setOnboardedMark("a")).not.toThrow();
  });
});
