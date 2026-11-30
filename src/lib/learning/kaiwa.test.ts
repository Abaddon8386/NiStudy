import { beforeEach, describe, expect, it } from "vitest";
import { choiceTurnCount, optionOrder, readKaiwaDone, saveKaiwaDone, type KaiwaTurn } from "./kaiwa";

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
}

describe("optionOrder", () => {
  it("là hoán vị của 0..n-1", () => {
    for (let t = 0; t < 20; t++) expect([...optionOrder("kaiwa-n5-x", t, 3)].sort()).toEqual([0, 1, 2]);
  });
  it("ổn định theo (id, lượt)", () => {
    expect(optionOrder("kaiwa-n5-x", 3, 3)).toEqual(optionOrder("kaiwa-n5-x", 3, 3));
  });
  it("không phải lúc nào cũng giữ thứ tự gốc", () => {
    const orders = new Set<string>();
    for (let t = 0; t < 30; t++) orders.add(optionOrder("kaiwa-n5-x", t, 3).join());
    expect(orders.size).toBeGreaterThan(1);
  });
});

describe("choiceTurnCount", () => {
  it("đếm lượt u", () => {
    const turns = [
      { speaker: "p", ja: "a", ruby: "a", vi: "a" },
      { speaker: "u", options: [] },
      { speaker: "p", ja: "b", ruby: "b", vi: "b" },
      { speaker: "u", options: [] },
    ] as KaiwaTurn[];
    expect(choiceTurnCount(turns)).toBe(2);
  });
});

describe("tiến độ hoàn thành cục bộ", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: memoryStorage() });
  });
  it("lưu theo userId và giữ điểm tốt nhất", () => {
    expect(saveKaiwaDone("u1", "k1", { score: 2, total: 4 })).toBe(true);
    expect(saveKaiwaDone("u1", "k1", { score: 1, total: 4 })).toBe(true);
    expect(readKaiwaDone("u1")).toEqual({ k1: { score: 2, total: 4 } });
    expect(saveKaiwaDone("u1", "k1", { score: 4, total: 4 })).toBe(true);
    expect(readKaiwaDone("u1").k1).toEqual({ score: 4, total: 4 });
    expect(readKaiwaDone("u2")).toEqual({});
  });
  it("dữ liệu hỏng trả rỗng; localStorage lỗi không ném", () => {
    localStorage.setItem("nihongo:kaiwa-done:u1", "{hong");
    expect(readKaiwaDone("u1")).toEqual({});
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: () => {
          throw new Error("no");
        },
        setItem: () => {
          throw new Error("no");
        },
      },
    });
    expect(readKaiwaDone("u1")).toEqual({});
    expect(saveKaiwaDone("u1", "k1", { score: 1, total: 1 })).toBe(false);
  });
});
