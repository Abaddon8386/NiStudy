import { describe, expect, it } from "vitest";
import type { QuizCard } from "@/lib/domain/quiz";
import { buildLookupIndex, compactKanjiReadings, lookupRuby, type LookupCard } from "./lookup";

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

describe("từ có okurigana (related)", () => {
  const idx = buildLookupIndex([
    v("vocab:r1", "来る", "くる", "đến"),
    v("vocab:r2", "来週", "らいしゅう", "tuần sau"),
    v("vocab:r3", "来月", "らいげつ", "tháng sau"),
    v("vocab:t0", "食らう", "たらう", "ăn ngấu nghiến"),
    v("vocab:t1", "食べる", "たべる", "ăn"),
    v("vocab:t2", "食べ物", "たべもの", "đồ ăn"),
    v("vocab:t3", "食べすぎる", "たべすぎる", "ăn quá nhiều", "N4"),
    v("vocab:t4", "食べ放題", "たべほうだい", "buffet"),
    v("vocab:s1", "新しい", "あたらしい", "mới"),
    v("vocab:s2", "新た", "あらた", "mới mẻ", "N4"),
    v("vocab:k1", "コーヒー", "こーひー", "cà phê"),
    k("kanji:来", "来", "lai", "đến"),
  ]);
  const ids = (r: ReturnType<typeof lookupRuby>) => r.related.map((x) => x.id);

  it("来[き]ます -> 来る; bỏ 来週/来月 vì phần còn lại có kanji", () => {
    const r = lookupRuby("来", "き", idx, "ます");
    expect(ids(r)).toEqual(["vocab:r1"]);
    expect(r.related[0]).toMatchObject({ word: "来る", reading: "くる", meaning: "đến", level: "N5" });
    expect(r.related[0].save).toMatchObject({ kind: "vocab", text: "来る" });
  });
  it("食[た]べ物[もの]: 食べ物 (okurigana giữa kanji) có mặt, từ khớp trail 'べ' xếp trước 食らう", () => {
    const r = lookupRuby("食", "た", idx, "べ");
    expect(ids(r)).toEqual(["vocab:t1", "vocab:t2", "vocab:t4"]);
    expect(r.related.map((x) => x.word)).toContain("食べ物");
    // Không có trail: 食らう (id nhỏ nhất, cùng cấp, cùng độ dài) xếp trước.
    expect(ids(lookupRuby("食", "た", idx))[0]).toBe("vocab:t0");
  });
  it("chạm 物 với lead '食べ' ra 食べ物 đầu tiên; lead không khớp thì không ra; hành vi chạm 食 không đổi", () => {
    expect(ids(lookupRuby("物", "もの", idx, "です", "食べ"))[0]).toBe("vocab:t2");
    expect(lookupRuby("物", "もの", idx, "です", "飲み").related).toEqual([]);
    expect(lookupRuby("物", "もの", idx, "です").related).toEqual([]);
    expect(ids(lookupRuby("食", "た", idx, "べ", ""))).toEqual(["vocab:t1", "vocab:t2", "vocab:t4"]);
  });
  it("từ ghép khớp ngữ cảnh đứng trước từ khác, không trùng, kiểm phần sau base", () => {
    const x = buildLookupIndex([v("vocab:a", "買い物", "かいもの", "mua sắm"), v("vocab:b", "物", "もの", "vật"), v("vocab:c", "物語", "ものがたり", "truyện"), v("vocab:d", "物の", "ものの", "x")]);
    // 物[もの]語: rest "語" ngoài trail "です" -> không nhận; 買い物 nhận vì rest rỗng.
    expect(lookupRuby("物", "もの", x, "です", "買い").related.map((r) => r.word)).toEqual(["買い物", "物の"]); // 物の: luật cũ (base đầu từ + kana)
  });
  it("vocab có example được trả kèm, không có thì null", () => {
    const withEx: LookupCard = { ...v("vocab:e", "学生", "がくせい", "sinh viên"), example: { ja: "学生[がくせい]です。", vi: "Là sinh viên." } };
    const r = lookupRuby("学生", "がくせい", buildLookupIndex([withEx, v("vocab:n", "先生", "せんせい", "thầy")]));
    expect(r.vocab?.example).toEqual({ ja: "学生[がくせい]です。", vi: "Là sinh viên." });
    expect(lookupRuby("先生", "せんせい", buildLookupIndex([v("vocab:n", "先生", "せんせい", "thầy")])).vocab?.example).toBeNull();
    const rel = lookupRuby("学", "がく", buildLookupIndex([{ ...withEx, text: "学ぶ" }]));
    expect(rel.related[0].example).toEqual({ ja: "学生[がくせい]です。", vi: "Là sinh viên." });
  });
  it("trail khớp (cả katakana) xếp trước từ khác", () => {
    // 新[あたら]しい: trail しい khớp 'し'; 新た (rest た) không khớp nhưng vẫn là từ liên quan.
    expect(ids(lookupRuby("新", "あたら", idx, "しい"))).toEqual(["vocab:s1", "vocab:s2"]);
    expect(ids(lookupRuby("新", "あら", idx, "た"))).toEqual(["vocab:s2", "vocab:s1"]);
    expect(ids(lookupRuby("新", "あたら", idx, "シイ"))[0]).toBe("vocab:s1");
  });
  it("không lặp vocab khớp chính xác; không trail thì xếp theo cấp rồi độ dài", () => {
    const withExact = buildLookupIndex([v("vocab:a", "来", "く", "x"), v("vocab:r1", "来る", "くる", "đến")]);
    const r = lookupRuby("来", "く", withExact);
    expect(r.vocab?.id).toBe("vocab:a");
    expect(ids(r)).toEqual(["vocab:r1"]);
    expect(ids(lookupRuby("食", "た", idx))).toEqual(["vocab:t0", "vocab:t1", "vocab:t2"]);
  });
  it("giới hạn 3 và chuẩn hóa NFC", () => {
    const many = buildLookupIndex(["る", "ろ", "れ", "り", "ら"].map((x, i) => v(`vocab:m${i}`, `食べ${x}`, "たべ", "m")));
    expect(lookupRuby("食", "た", many, "べ").related).toHaveLength(3);
    const g = buildLookupIndex([v("vocab:d", "飲む", "のむ", "uống")]);
    expect(lookupRuby("飲".normalize("NFD"), "の", g, "みます").related.map((x) => x.word)).toEqual(["飲む"]);
  });
});

describe("âm On/Kun của kanji", () => {
  it("compactKanjiReadings: 4 âm đầu, gộp okurigana, nối '、'", () => {
    expect(compactKanjiReadings(["ガク"], ["まな.ぶ"])).toBe("ガク、まな(ぶ)");
    expect(compactKanjiReadings(["イチ", "イツ"], ["ひと-", "ひと.つ", "はじ.め"])).toBe("イチ、イツ、ひと(つ)、はじ(め)");
    expect(compactKanjiReadings()).toBe("");
  });
  it("hit và save của kanji mang readings", () => {
    const card: LookupCard = { ...k("kanji:学", "学", "học", "học tập"), onReadings: ["ガク"], kunReadings: ["まな.ぶ"] };
    const r = lookupRuby("学", "がく", buildLookupIndex([card]));
    expect(r.kanji[0].readings).toBe("ガク、まな(ぶ)");
    expect(r.kanji[0].save.reading).toBe("ガク、まな(ぶ)");
  });
  it("thiếu on/kun thì rỗng", () => {
    expect(lookupRuby("学", "がく", buildLookupIndex([k("kanji:学", "学", "học", "x")])).kanji[0].save.reading).toBe("");
  });
});
