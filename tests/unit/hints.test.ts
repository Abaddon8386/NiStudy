import { describe, expect, it } from "vitest";
import { hintsFor, meaningInitials } from "@/lib/domain/hints";
import type { SessionCard } from "@/lib/domain/queue";

const mk = (kind: string, details: unknown): SessionCard =>
  ({ card: { id: `${kind}:x`, kind, level: "N5" }, details, state: null, isNew: true }) as unknown as SessionCard;

const vocab = (over: object = {}) =>
  mk("vocab", { jmdict_seq: 1, word: "学生", reading: "がくせい", meaning_vi: "học sinh", ...over });
const kanji = (over: object = {}) =>
  mk("kanji", {
    kanji: "学",
    han_viet_main: "HỌC",
    han_viet_other: [],
    meaning_vi: "học",
    on_readings: ["ガク"],
    kun_readings: ["まな.ぶ"],
    examples: [{ word: "学生", reading: "がくせい", meaning_vi: "sinh viên" }],
    ...over,
  });

describe("meaningInitials", () => {
  it("lấy chữ cái đầu mỗi từ", () => {
    expect(meaningInitials("học sinh")).toBe("h… s…");
    expect(meaningInitials("đi")).toBe("đ…");
    expect(meaningInitials("ăn cơm")).toBe("ă… c…");
  });
  it("chỉ lấy nghĩa đầu và bỏ phần trong ngoặc", () => {
    expect(meaningInitials("sách; quyển sách")).toBe("s…");
    expect(meaningInitials("đi, đến")).toBe("đ…");
    expect(meaningInitials("(thân mật) bạn bè")).toBe("b… b…");
    expect(meaningInitials("nhà (của mình)")).toBe("n…");
  });
  it("chuẩn hóa NFC", () => {
    expect(meaningInitials("ă".normalize("NFD"))).toBe("ă…");
  });
  it("null khi không có chữ", () => {
    expect(meaningInitials(null)).toBeNull();
    expect(meaningInitials("")).toBeNull();
    expect(meaningInitials("(ghi chú)")).toBeNull();
  });
});

describe("hintsFor", () => {
  it("vocab có kanji: cách đọc rồi chữ đầu nghĩa", () => {
    expect(hintsFor(vocab())).toEqual([
      { label: "Cách đọc", text: "がくせい", ja: true },
      { label: "Nghĩa bắt đầu bằng", text: "h… s…" },
    ]);
  });
  it("vocab chỉ kana: bỏ tầng cách đọc; thiếu nghĩa: bỏ tầng nghĩa", () => {
    expect(hintsFor(vocab({ word: "ありがとう", reading: "ありがとう" })).map((h) => h.label)).toEqual([
      "Nghĩa bắt đầu bằng",
    ]);
    expect(hintsFor(vocab({ meaning_vi: null })).map((h) => h.label)).toEqual(["Cách đọc"]);
    expect(hintsFor(vocab({ word: "あ", reading: "あ", meaning_vi: null }))).toEqual([]);
  });
  it("kanji có ví dụ", () => {
    expect(hintsFor(kanji())).toEqual([
      { label: "Từ có chữ này", text: "学生（がくせい）", ja: true },
      { label: "Âm Hán Việt bắt đầu bằng", text: "H…" },
    ]);
  });
  it("kanji không ví dụ dùng âm On/Kun (tối đa 3)", () => {
    const h = hintsFor(kanji({ examples: [], on_readings: ["ガク", "ラク"], kun_readings: ["まな.ぶ", "たの.しい"] }));
    expect(h[0]).toEqual({ label: "Từ có chữ này", text: "ガク、ラク、まなぶ", ja: true });
  });
  it("kanji thiếu Hán Việt: bỏ tầng đó; thiếu hết: rỗng", () => {
    expect(hintsFor(kanji({ han_viet_main: null })).map((h) => h.label)).toEqual(["Từ có chữ này"]);
    expect(hintsFor(kanji({ han_viet_main: null, examples: [], on_readings: [], kun_readings: [] }))).toEqual([]);
  });
  it("kana, ngữ pháp, thiếu details: rỗng", () => {
    expect(hintsFor(mk("kana", { kana: "い", romaji: "i" }))).toEqual([]);
    expect(hintsFor(mk("grammar", { title: "は" }))).toEqual([]);
    expect(hintsFor(mk("vocab", null))).toEqual([]);
  });
});
