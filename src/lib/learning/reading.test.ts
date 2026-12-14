import { describe, expect, it, vi } from "vitest";

const pages: { from: number; to: number }[] = [];
let respond: (from: number) => { data: unknown[] | null; error: unknown } = () => ({ data: [], error: null });
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    from: () => {
      const chain = {
        select: () => chain,
        order: () => chain,
        range: (from: number, to: number) => {
          pages.push({ from, to });
          return Promise.resolve(respond(from));
        },
      };
      return chain;
    },
  }),
}));

import { myReadingResults, scoreReading } from "./reading";

describe("myReadingResults", () => {
  it("đọc hết các trang (1000 hàng/trang), không dừng ở trang đầu", async () => {
    pages.length = 0;
    const first = Array.from({ length: 1000 }, (_, i) => ({ passage_id: `p${i}`, study_date: "2026-12-01", correct: 1, total: 3 }));
    respond = (from) =>
      from === 0
        ? { data: first, error: null }
        : { data: [{ passage_id: "p0", study_date: "2026-12-05", correct: 3, total: 3 }, { passage_id: "extra", study_date: "2026-12-02", correct: 2, total: 3 }], error: null };
    const m = await myReadingResults();
    expect(pages).toEqual([{ from: 0, to: 999 }, { from: 1000, to: 1999 }]);
    expect(m.size).toBe(1001);
    expect(m.get("p0")).toEqual({ best: 3, total: 3, lastDate: "2026-12-05" });
    expect(m.get("extra")?.best).toBe(2);
  });
  it("ném lỗi khi một trang lỗi", async () => {
    respond = () => ({ data: null, error: { message: "x" } });
    await expect(myReadingResults()).rejects.toThrow();
  });
});

const qs = [{ answer: 0 }, { answer: 2 }, { answer: 3 }];

describe("scoreReading", () => {
  it("đúng hết", () => {
    expect(scoreReading(qs, [0, 2, 3])).toEqual({ correct: 3, total: 3, perQuestion: [true, true, true] });
  });
  it("đúng một phần", () => {
    expect(scoreReading(qs, [0, 1, 3])).toEqual({ correct: 2, total: 3, perQuestion: [true, false, true] });
  });
  it("chưa trả lời hoặc thiếu phần tử tính là sai; đáp án 0 vẫn đúng", () => {
    expect(scoreReading(qs, [0, null])).toEqual({ correct: 1, total: 3, perQuestion: [true, false, false] });
  });
  it("không có câu hỏi", () => {
    expect(scoreReading([], [])).toEqual({ correct: 0, total: 0, perQuestion: [] });
  });
});
