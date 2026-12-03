import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ONBOARDED_MARK_PREFIX } from "@/lib/profile/onboarded-mark";
import { clearLocalData } from "./clear-local-data";

function fakeStorage() {
  const m = new Map<string, string>();
  return {
    m,
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  };
}

describe("clearLocalData: localStorage", () => {
  let s: ReturnType<typeof fakeStorage>;
  beforeEach(() => {
    s = fakeStorage();
    vi.stubGlobal("localStorage", s);
    vi.stubGlobal("sessionStorage", fakeStorage());
  });
  afterEach(() => vi.unstubAllGlobals());

  it("xóa mọi dấu nihongo:onboarded:*, giữ khóa không liên quan", async () => {
    s.setItem(`${ONBOARDED_MARK_PREFIX}a`, "1");
    s.setItem(`${ONBOARDED_MARK_PREFIX}b`, "1");
    s.setItem("nihongo:noi-practiced:a", "x");
    s.setItem("khac:giu-lai", "y");
    await clearLocalData();
    expect([...s.m.keys()]).toEqual(["khac:giu-lai"]);
  });
});
