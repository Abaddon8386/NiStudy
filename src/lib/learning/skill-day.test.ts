import { beforeEach, describe, expect, it, vi } from "vitest";
import { markSkillDone, readSkillDoneToday, skillDayKey } from "./skill-day";

const T = "2026-12-22";

beforeEach(() => {
  const m = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  });
});

describe("skill-day", () => {
  it("ghi rồi đọc, không trùng", () => {
    markSkillDone("u1", "noi", T);
    markSkillDone("u1", "noi", T);
    markSkillDone("u1", "kaiwa", T);
    expect([...readSkillDoneToday("u1", T)].sort()).toEqual(["kaiwa", "noi"]);
    expect(JSON.parse(localStorage.getItem(skillDayKey("u1"))!).skills).toHaveLength(2);
  });
  it("đổi ngày thì thay mới", () => {
    markSkillDone("u1", "noi", "2026-12-21");
    markSkillDone("u1", "kaiwa", T);
    expect([...readSkillDoneToday("u1", T)]).toEqual(["kaiwa"]);
    expect(readSkillDoneToday("u1", "2026-12-21").size).toBe(0);
  });
  it("dữ liệu hỏng thì rỗng và ghi đè được", () => {
    localStorage.setItem(skillDayKey("u1"), "{không phải json");
    expect(readSkillDoneToday("u1", T).size).toBe(0);
    localStorage.setItem(skillDayKey("u1"), JSON.stringify({ date: T, skills: "x" }));
    expect(readSkillDoneToday("u1", T).size).toBe(0);
    markSkillDone("u1", "ngu-phap", T);
    expect([...readSkillDoneToday("u1", T)]).toEqual(["ngu-phap"]);
  });
  it("lọc kỹ năng lạ, tách theo người dùng", () => {
    localStorage.setItem(skillDayKey("u1"), JSON.stringify({ date: T, skills: ["noi", "doc"] }));
    expect([...readSkillDoneToday("u1", T)]).toEqual(["noi"]);
    expect(readSkillDoneToday("u2", T).size).toBe(0);
  });
});
