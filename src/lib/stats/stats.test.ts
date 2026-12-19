import { describe, expect, it } from "vitest";
import {
  addDays,
  buildHeatGrid,
  buildReadiness,
  describeCard,
  formatDayMonth,
  gridStart,
  heatLevel,
  isSolid,
  mockScores,
  pickLapsed,
  quizScores,
  weekdayIndex,
} from "./index";

describe("isSolid", () => {
  it("cần state 2 và scheduled_days >= 21", () => {
    expect(isSolid({ state: 2, scheduled_days: 21 })).toBe(true);
    expect(isSolid({ state: 2, scheduled_days: 20 })).toBe(false);
    expect(isSolid({ state: 3, scheduled_days: 60 })).toBe(false);
    expect(isSolid({ state: 1, scheduled_days: 60 })).toBe(false);
  });
});

describe("buildReadiness", () => {
  const cards = [
    { id: "kanji:a", kind: "kanji", level: "N5" },
    { id: "kanji:b", kind: "kanji", level: "N5" },
    { id: "vocab:a", kind: "vocab", level: "N5" },
    { id: "grammar:a", kind: "grammar", level: "N5" },
    { id: "vocab:n4", kind: "vocab", level: "N4" },
    { id: "kana:a", kind: "kana", level: null },
    { id: "kana:i", kind: "kana", level: null },
  ];
  it("không dữ liệu: mọi số 0, pct 0", () => {
    const r = buildReadiness([], []);
    expect(r.levels.map((l) => [l.level, l.total, l.pct])).toEqual([["N5", 0, 0], ["N4", 0, 0]]);
    expect(r.kana).toEqual({ kind: "kana", total: 0, learned: 0, solid: 0 });
  });
  it("đếm tổng, đã học, nhớ chắc theo cấp và loại", () => {
    const r = buildReadiness(cards, [
      { card_id: "kanji:a", state: 2, scheduled_days: 30 },
      { card_id: "kanji:b", state: 1, scheduled_days: 1 },
      { card_id: "vocab:a", state: 2, scheduled_days: 21 },
      { card_id: "kana:a", state: 2, scheduled_days: 40 },
      { card_id: "gone:x", state: 2, scheduled_days: 99 }, // thẻ không còn published
    ]);
    const n5 = r.levels[0];
    expect(n5.kinds).toEqual([
      { kind: "kanji", total: 2, learned: 2, solid: 1 },
      { kind: "vocab", total: 1, learned: 1, solid: 1 },
      { kind: "grammar", total: 1, learned: 0, solid: 0 },
    ]);
    expect([n5.total, n5.learned, n5.solid, n5.pct]).toEqual([4, 3, 2, 50]);
    expect(r.levels[1]).toMatchObject({ level: "N4", total: 1, learned: 0, solid: 0, pct: 0 });
    expect(r.kana).toEqual({ kind: "kana", total: 2, learned: 1, solid: 1 });
  });
  it("cấp không có thẻ: total 0, không chia cho 0", () => {
    const r = buildReadiness([{ id: "vocab:a", kind: "vocab", level: "N5" }], []);
    expect(r.levels[1].pct).toBe(0);
    expect(r.levels[1].kinds.every((k) => k.total === 0)).toBe(true);
  });
  it("bỏ qua thẻ cấp hoặc loại lạ", () => {
    const r = buildReadiness([{ id: "x", kind: "vocab", level: "N3" }, { id: "y", kind: "other", level: "N5" }], []);
    expect(r.levels[0].total).toBe(0);
  });
});

describe("ngày", () => {
  it("addDays qua tháng, năm, năm nhuận", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(addDays("2026-12-14", -7)).toBe("2026-12-07");
  });
  it("weekdayIndex: 14/12/2026 là Thứ hai, 20/12 là Chủ nhật", () => {
    expect(weekdayIndex("2026-12-14")).toBe(0);
    expect(weekdayIndex("2026-12-20")).toBe(6);
  });
  it("formatDayMonth", () => expect(formatDayMonth("2026-12-05")).toBe("05/12"));
});

describe("heatLevel", () => {
  it("các biên", () => {
    expect([0, 1, 4, 5, 14, 15, 29, 30, 500].map(heatLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe("buildHeatGrid", () => {
  it("không dữ liệu: 12 cột x 7 ô, tổng 0", () => {
    const g = buildHeatGrid([], "2026-12-17");
    expect(g.weeks).toHaveLength(12);
    expect(g.weeks.every((w) => w.length === 7)).toBe(true);
    expect([g.total, g.activeDays]).toEqual([0, 0]);
  });
  it("cột cuối chứa hôm nay; ngày sau hôm nay là ô trống 'chưa tới'", () => {
    const g = buildHeatGrid(["2026-12-17"], "2026-12-17"); // thứ năm
    const last = g.weeks[11];
    expect(last[0].date).toBe("2026-12-14");
    expect(last[3]).toMatchObject({ date: "2026-12-17", count: 1, future: false });
    expect(last[4]).toMatchObject({ date: "2026-12-18", future: true, count: 0, label: "Thứ sáu 18/12: chưa tới" });
  });
  it("hôm nay là Thứ hai: tuần cuối chỉ có 1 ô đã tới; ô đầu lưới là 11 tuần trước", () => {
    const g = buildHeatGrid([], "2026-12-14");
    expect(g.weeks[11].filter((c) => !c.future)).toHaveLength(1);
    expect(g.weeks[0][0].date).toBe("2026-09-28");
    expect(gridStart("2026-12-14")).toBe("2026-09-28");
  });
  it("hôm nay là Chủ nhật: tuần cuối đủ 7 ngày đã tới", () => {
    const g = buildHeatGrid([], "2026-12-20");
    expect(g.weeks[11].every((c) => !c.future)).toBe(true);
    expect(g.weeks[11][6].date).toBe("2026-12-20");
  });
  it("đếm lượt, mức đậm, nhãn; ngày ngoài lưới hoặc tương lai không tính", () => {
    const dates = [...Array(23).fill("2026-12-14"), "2026-12-16", "2026-09-27", "2026-12-18"];
    const g = buildHeatGrid(dates, "2026-12-17");
    const mon = g.weeks[11][0];
    expect(mon).toMatchObject({ count: 23, level: 3, label: "Thứ hai 14/12: 23 lượt" });
    expect(g.weeks[11][2].label).toBe("Thứ tư 16/12: 1 lượt");
    expect(g.total).toBe(24);
    expect(g.activeDays).toBe(2);
  });
  it("ngày học vẫn đúng khi hôm nay là mùng 1 đầu năm", () => {
    const g = buildHeatGrid(["2027-01-01"], "2027-01-01");
    expect(g.weeks[11].find((c) => c.date === "2027-01-01")?.count).toBe(1);
  });
});

describe("pickLapsed", () => {
  const cards = ["a", "b", "c", "d"].map((x) => ({ id: `vocab:${x}`, kind: "vocab", level: "N5" }));
  it("trống khi không thẻ nào quên từ 3 lần", () => {
    expect(pickLapsed([{ card_id: "vocab:a", lapses: 2 }], cards)).toEqual([]);
    expect(pickLapsed([], cards)).toEqual([]);
  });
  it("lọc >= 3, bỏ thẻ không published, sắp lapses giảm dần rồi theo id", () => {
    const r = pickLapsed(
      [
        { card_id: "vocab:c", lapses: 3 },
        { card_id: "vocab:a", lapses: 7 },
        { card_id: "vocab:b", lapses: 3 },
        { card_id: "vocab:zz", lapses: 99 },
        { card_id: "vocab:d", lapses: 2 },
      ],
      cards,
    );
    expect(r.map((x) => [x.card.id, x.lapses])).toEqual([["vocab:a", 7], ["vocab:b", 3], ["vocab:c", 3]]);
  });
  it("tối đa 20", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ id: `vocab:${String(i).padStart(2, "0")}`, kind: "vocab", level: "N5" }));
    const r = pickLapsed(many.map((c, i) => ({ card_id: c.id, lapses: 3 + i })), many);
    expect(r).toHaveLength(20);
    expect(r[0].lapses).toBe(32);
  });
});

describe("describeCard", () => {
  it("vocab, kanji, kana, grammar", () => {
    expect(describeCard("vocab", { word: "水", reading: "みず", meaning_vi: "nước" })).toEqual({ text: "水", reading: "みず", hanViet: null, meaning: "nước" });
    expect(describeCard("kanji", { kanji: "水", han_viet_main: "thủy", meaning_vi: "nước" })).toEqual({ text: "水", reading: "", hanViet: "thủy", meaning: "nước" });
    expect(describeCard("kana", { kana: "あ", romaji: "a" })?.text).toBe("あ");
    expect(describeCard("grammar", { title: "〜ています", meaning_vi: "đang" })?.meaning).toBe("đang");
  });
  it("thiếu chi tiết: null", () => {
    expect(describeCard("vocab", null)).toBeNull();
    expect(describeCard("vocab", {})).toBeNull();
    expect(describeCard("other", { word: "x" })).toBeNull();
  });
});

describe("điểm", () => {
  it("quizScores: mới nhất trước, tối đa 10, % trên 10 câu", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
      study_date: `2026-12-${String(i + 1).padStart(2, "0")}`,
      correct: i % 11,
      finished_at: `2026-12-${String(i + 1).padStart(2, "0")}T10:00:00Z`,
    }));
    const s = quizScores(rows);
    expect(s).toHaveLength(10);
    expect(s[0]).toMatchObject({ date: "12/12", correct: 0, total: 10, pct: 0 });
    expect(s[1]).toMatchObject({ date: "11/12", correct: 10, pct: 100 });
    expect(quizScores([])).toEqual([]);
  });
  it("mockScores: % và mốc đạt", () => {
    const t = new Date(2026, 11, 5, 9, 0).getTime();
    const s = mockScores(
      [
        { level: "N5", finishedAt: t, correct: 24, total: 40 },
        { level: "N4", finishedAt: t, correct: 22, total: 40 },
        { level: "N5", finishedAt: t, correct: 0, total: 0 },
      ],
      60,
    );
    expect(s.map((x) => [x.pct, x.pass])).toEqual([[60, true], [55, false], [0, false]]);
    expect(s[0].date).toBe("05/12");
    expect(mockScores([], 60)).toEqual([]);
  });
});
