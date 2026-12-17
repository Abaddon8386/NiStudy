import { describe, expect, it } from "vitest";
import type { QuizCard } from "@/lib/domain/quiz";
import { buildLookupIndex, lookupRuby } from "./lookup";

const v = (id: string, text: string, reading: string, meaningVi: string, level = "N5"): QuizCard => ({
  id, kind: "vocab", level, text, reading, meaningVi, hanViet: null,
});
const k = (id: string, text: string, hanViet: string, meaningVi: string, level = "N5"): QuizCard => ({
  id, kind: "kanji", level, text, reading: null, meaningVi, hanViet,
});

const pool = [
  v("vocab:1", "学生", "がくせい", "sinh viên"),
  v("vocab:2", "大人", "おとな", "người lớn"),
  v("vocab:3", "大人", "たいじん", "đại nhân", "N4"),
  k("kanji:学", "学", "học", "học"),
  k("kanji:生", "生", "SINH", "sinh"),
  k("kanji:大", "大", "đại", "to"),
  { id: "vocab:9", kind: "vocab", level: "N5", text: null, reading: null, meaningVi: null, hanViet: null } as QuizCard,
];
const index = buildLookupIndex(pool);

describe("lookupRuby", () => {
  it("khớp vocab: nghĩa, cấp, và Hán Việt HOA của từng kanji", () => {
    const r = lookupRuby("学生", "がくせい", index);
    expect(r.vocab).toMatchObject({ id: "vocab:1", meaning: "sinh viên", level: "N5", reading: "がくせい" });
    expect(r.kanji.map((x) => [x.char, x.hanViet])).toEqual([["学", "HỌC"], ["生", "SINH"]]);
    expect(r.vocab?.save).toMatchObject({ id: "vocab:1", kind: "vocab", text: "学生", level: "N5" });
    expect(r.kanji[0].save).toMatchObject({ id: "kanji:学", kind: "kanji", hanViet: "HỌC" });
  });
  it("cùng chữ khác cách đọc: chọn thẻ khớp furigana (kể cả katakana)", () => {
    expect(lookupRuby("大人", "たいじん", index).vocab?.id).toBe("vocab:3");
    expect(lookupRuby("大人", "タイジン", index).vocab?.id).toBe("vocab:3");
    expect(lookupRuby("大人", "ひと", index).vocab?.id).toBe("vocab:2");
  });
  it("không có vocab nhưng có kanji", () => {
    const r = lookupRuby("大学", "だいがく", index);
    expect(r.vocab).toBeNull();
    expect(r.kanji.map((x) => x.char)).toEqual(["大", "学"]);
  });
  it("không tìm thấy gì: chỉ còn cách đọc", () => {
    const r = lookupRuby("猫", "ねこ", index);
    expect(r).toMatchObject({ base: "猫", reading: "ねこ", vocab: null, kanji: [] });
  });
  it("chuẩn hóa NFC và bỏ kanji lặp", () => {
    const idx = buildLookupIndex([k("kanji:x", "大", "ĐẠI".normalize("NFD"), "to")]);
    const r = lookupRuby("大大", "おお", idx);
    expect(r.kanji).toHaveLength(1);
    expect(r.kanji[0].hanViet).toBe("ĐẠI".normalize("NFC"));
  });
  it("thẻ thiếu chữ bị bỏ qua", () => {
    expect(index.vocab.size).toBe(2);
  });
});
