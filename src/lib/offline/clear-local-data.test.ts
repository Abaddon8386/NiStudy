import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KAIWA_DONE_PREFIX } from "@/lib/learning/kaiwa";
import { ONBOARDED_MARK_PREFIX } from "@/lib/profile/onboarded-mark";
import { gamesStorageKey } from "@/lib/games/records";
import { MISTAKES_PREFIX } from "@/lib/mistakes/mistakes";
import { skillDayKey } from "@/lib/learning/skill-day";
import { savedKey } from "@/lib/saved/saved";
import { MOCK_STORAGE_PREFIX } from "@/lib/mock-test/storage";
import { clearLocalData } from "./clear-local-data";
import { deleteUserData } from "./db";

vi.mock("./db", () => ({ deleteUserData: vi.fn(async () => {}) }));
vi.mock("@/lib/learning/outbox", () => ({ clearOutbox: vi.fn() }));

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
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.mocked(deleteUserData).mockClear();
  });

  it("chỉ xóa khóa của userId đang đăng xuất; giữ khóa người khác và khóa không liên quan", async () => {
    s.setItem(`${ONBOARDED_MARK_PREFIX}a`, "1");
    s.setItem(`${ONBOARDED_MARK_PREFIX}b`, "1");
    s.setItem("nihongo:noi-practiced:a:p1", "x");
    s.setItem("nihongo:noi-practiced:b:p1", "x");
    s.setItem(`${MOCK_STORAGE_PREFIX}progress:a`, "{}");
    s.setItem(`${MOCK_STORAGE_PREFIX}history:a`, "[]");
    s.setItem(`${MOCK_STORAGE_PREFIX}history:b`, "[]");
    s.setItem(`${KAIWA_DONE_PREFIX}a`, "{}");
    s.setItem(`${KAIWA_DONE_PREFIX}b`, "{}");
    s.setItem(gamesStorageKey("a"), "{}");
    s.setItem(gamesStorageKey("b"), "{}");
    s.setItem(`${MISTAKES_PREFIX}a`, "[]");
    s.setItem(`${MISTAKES_PREFIX}b`, "[]");
    s.setItem(savedKey("a"), "[]");
    s.setItem(savedKey("b"), "[]");
    s.setItem(skillDayKey("a"), "{}");
    s.setItem(skillDayKey("b"), "{}");
    s.setItem("khac:giu-lai", "y");
    await clearLocalData("a");
    expect([...s.m.keys()].sort()).toEqual(
      [
        `${ONBOARDED_MARK_PREFIX}b`,
        "nihongo:noi-practiced:b:p1",
        `${MOCK_STORAGE_PREFIX}history:b`,
        `${KAIWA_DONE_PREFIX}b`,
        gamesStorageKey("b"),
        `${MISTAKES_PREFIX}b`,
        savedKey("b"),
        skillDayKey("b"),
        "khac:giu-lai",
      ].sort(),
    );
    expect(deleteUserData).toHaveBeenCalledWith("a");
  });

  it("chưa biết userId: không xóa gì của ai (localStorage lẫn IndexedDB)", async () => {
    s.setItem(`${ONBOARDED_MARK_PREFIX}a`, "1");
    s.setItem(`${KAIWA_DONE_PREFIX}a`, "{}");
    await clearLocalData(null);
    await clearLocalData();
    expect(s.m.size).toBe(2);
    expect(deleteUserData).not.toHaveBeenCalled();
  });

  it("xóa tiến độ kaiwa theo người dùng, giữ tùy chọn thiết bị dùng chung", async () => {
    s.setItem(`${KAIWA_DONE_PREFIX}a`, "{}");
    s.setItem(`${KAIWA_DONE_PREFIX}b`, "{}");
    s.setItem(`${ONBOARDED_MARK_PREFIX}b`, "1");
    const device = [
      "nihongo:auto-speak",
      "nihongo:reading-furigana",
      "nihongo:reading-translation",
      "nihongo:listening-speed",
      "nihongo:listening-transcript",
      "nihongo:quiz-mode",
    ];
    for (const k of device) s.setItem(k, "1");
    s.setItem("nihongo:home-stamped:a", "2026-12-01");
    s.setItem("nihongo:home-stamped:b", "2026-12-01");
    s.setItem("nihongo:streak-milestones:a", "[3]");
    s.setItem("nihongo:streak-milestones:b", "[3]");
    await clearLocalData("a");
    s.m.delete(`${KAIWA_DONE_PREFIX}b`);
    s.m.delete(`${ONBOARDED_MARK_PREFIX}b`);
    expect(s.m.has("nihongo:home-stamped:a")).toBe(false);
    s.m.delete("nihongo:home-stamped:b");
    expect(s.m.has("nihongo:streak-milestones:a")).toBe(false);
    s.m.delete("nihongo:streak-milestones:b");
    expect([...s.m.keys()].sort()).toEqual([...device].sort());
  });
});
