import { describe, expect, it } from "vitest";
import {
  buildClozeDistractorMap,
  clozeCandidates,
  clozeOf,
  posGroup,
  validateVocabClozeSet,
} from "../../scripts/data/lib/vocab-cloze.mjs";

const kanji = new Map<string, string>([
  ["川", "N5"],
  ["長", "N5"],
  ["高", "N5"],
  ["冷", "N4"],
  ["水", "N5"],
]);
const v = (i: number, word: string, reading: string, level = "N5") => ({ card_id: `vocab:${i}`, level, word, reading, meaning_vi: `nghĩa ${i}` });
const vocab = [
  v(1, "長い", "ながい"),
  v(2, "高い", "たかい"),
  v(3, "おいしい", "おいしい"),
  v(4, "まずい", "まずい"),
  v(5, "かわいい", "かわいい"),
  v(6, "ながい", "ながい"), // đồng âm với 長い
  v(7, "食べる", "たべる"), // khác dạng đuôi
  v(8, "冷たい", "つめたい", "N4"),
  v(9, "水", "みず"),
  v(10, "川", "かわ"),
];
const examples = new Map([
  ["vocab:1", { ja: "この 川[かわ]は 長[なが]いです。" }],
  ["vocab:8", { ja: "冷[つめ]たい 水[みず]を ください。" }],
  ["vocab:9", { ja: "冷[つめ]たい 水[みず]を ください。" }],
]);
const row = (over: Record<string, string> = {}) => ({
  card_id: "vocab:1",
  word: "長い",
  d1: "おいしい",
  d2: "まずい",
  d3: "かわいい",
  bo: "",
  trang_thai: "nhap",
  nguoi_bien_soan: "test",
  ghi_chu: "",
  ...over,
});
const run = (rows: Record<string, string>[], file = "n5.csv") =>
  validateVocabClozeSet([{ file, level: file.slice(0, 2).toUpperCase(), rows, header: Object.keys(rows[0] ?? row()) }], vocab, examples, kanji);

describe("validateVocabClozeSet", () => {
  it("dòng hợp lệ không có lỗi", () => expect(run([row()])).toEqual([]));

  it("card_id không tồn tại hoặc không có câu cloze dùng được", () => {
    expect(run([row({ card_id: "vocab:999" })].map((r) => r)).join("|")).toContain("không có trong vocab");
    expect(run([row({ card_id: "vocab:2", word: "高い" })]).join("|")).toContain("không có câu điền từ dùng được");
  });

  it("word phải khớp từ của thẻ", () => expect(run([row({ word: "高い" })]).join("|")).toContain("không khớp từ của thẻ"));

  it("thiếu nhiễu, trùng nhau, trùng word", () => {
    expect(run([row({ d3: "" })]).join("|")).toContain("phải đủ 3 từ");
    expect(run([row({ d2: "おいしい" })]).join("|")).toContain("trùng nhau");
    expect(run([row({ d1: "長い" })]).join("|")).toContain("trùng word");
  });

  it("nhiễu phải là từ vựng có thật trong dữ liệu", () => expect(run([row({ d1: "うつくしい" })]).join("|")).toContain("không phải từ vựng N5 hoặc thấp hơn"));

  it("nhiễu đồng âm với từ đích bị loại", () => expect(run([row({ d1: "ながい" })]).join("|")).toContain("đồng âm"));

  it("nhiễu khác dạng đuôi bị loại", () => expect(run([row({ d1: "食べる" })]).join("|")).toContain("khác dạng đuôi"));

  it("nhiễu đã nằm trong câu bị loại", () => {
    const r = validateVocabClozeSet(
      [{ file: "n5.csv", level: "N5", rows: [row({ d1: "高い" })], header: Object.keys(row()) }],
      vocab,
      new Map([["vocab:1", { ja: "この 川[かわ]は 高[たか]いし 長[なが]いです。" }]]),
      kanji,
    );
    expect(r.join("|")).toContain("đã nằm trong câu");
  });

  it("nhiễu cấp cao hơn thẻ bị loại, cấp thấp hơn được phép", () => {
    expect(run([row({ d1: "冷たい" })]).join("|")).toContain("không phải từ vựng N5 hoặc thấp hơn");
    const n4 = validateVocabClozeSet(
      [{ file: "n4.csv", level: "N4", rows: [row({ card_id: "vocab:8", word: "冷たい", d1: "おいしい", d2: "まずい", d3: "かわいい" })], header: Object.keys(row()) }],
      vocab,
      examples,
      kanji,
    );
    expect(n4).toEqual([]);
  });

  it("kanji ngoài cấp trong nhiễu bị loại", () => {
    const list = [...vocab, v(11, "遠い", "とおい")];
    const r = validateVocabClozeSet([{ file: "n5.csv", level: "N5", rows: [row({ d1: "遠い" })], header: Object.keys(row()) }], list, examples, kanji);
    expect(r.join("|")).toContain("kanji ngoài cấp N5");
  });

  it("trạng thái, người soạn, trùng dòng, sai cấp", () => {
    expect(run([row({ trang_thai: "xong" })]).join("|")).toContain("trang_thai");
    expect(run([row({ nguoi_bien_soan: "" })]).join("|")).toContain("nguoi_bien_soan rỗng");
    expect(run([row(), row()]).join("|")).toContain("trùng dòng");
    expect(run([row()], "n4.csv").join("|")).toContain("thẻ thuộc N5, không phải N4");
  });

  it("dòng bỏ (bo=1): không nhiễu, cần lý do, giá trị bo hợp lệ", () => {
    const skip = { d1: "", d2: "", d3: "", bo: "1", ghi_chu: "mọi tính từ い đều hợp" };
    expect(run([row(skip)])).toEqual([]);
    expect(run([row({ ...skip, ghi_chu: "" })]).join("|")).toContain("phải nêu lý do");
    expect(run([row({ ...skip, d1: "おいしい" })]).join("|")).toContain("phải để trống d1..d3");
    expect(run([row({ ...skip, word: "高い" })]).join("|")).toContain("không khớp từ của thẻ");
    expect(run([row({ ...skip, nguoi_bien_soan: "" })]).join("|")).toContain("nguoi_bien_soan rỗng");
    expect(run([row({ bo: "2" })]).join("|")).toContain("bo phải");
    expect(run([row({ bo: "0" })])).toEqual([]);
    expect(run([row({ d1: "" })]).join("|")).toContain("phải đủ 3 từ");
  });

  it("từ đích thuộc nhóm noun/adj-na/adv/counter: kiểm cùng nhóm POS thay cho dạng đuôi", () => {
    const g = (list: ReturnType<typeof v>[], groups: Record<number, string>) => list.map((x, i) => ({ ...x, group: groups[i + 1] }));
    // きれい (adj-na, đuôi い): nhiễu là adj-i bị loại dù cùng đuôi; adj-na khác đuôi được nhận.
    const list = g([...vocab, v(12, "げんき", "げんき"), v(13, "しずか", "しずか"), v(14, "にぎやか", "にぎやか")], { 1: "adj-i", 2: "adj-i", 3: "adj-i", 4: "adj-i", 5: "adj-i", 11: "adj-na", 12: "adj-na", 13: "adj-na" });
    const t = list.map((x) => (x.card_id === "vocab:5" ? { ...x, group: "adj-na" } : x));
    const r = (d: string[]) => validateVocabClozeSet([{ file: "n5.csv", level: "N5", rows: [row({ card_id: "vocab:5", word: "かわいい", d1: d[0], d2: d[1], d3: d[2] })], header: Object.keys(row()) }], t, new Map([["vocab:5", { ja: "この 川[かわ]は かわいいです。" }]]), kanji);
    expect(r(["げんき", "しずか", "にぎやか"])).toEqual([]);
    expect(r(["おいしい", "しずか", "にぎやか"]).join("|")).toContain("khác từ loại");
  });

  it("thiếu cột trong tiêu đề", () => {
    const r = validateVocabClozeSet([{ file: "n5.csv", level: "N5", rows: [], header: ["card_id", "word"] }], vocab, examples, kanji);
    expect(r.join("|")).toContain("thiếu cột");
  });
});

describe("buildClozeDistractorMap", () => {
  const files = [
    { file: "n5.csv", level: "N5", rows: [row(), row({ card_id: "vocab:0", trang_thai: "duyet", d1: "x", d2: "y", d3: "z" })] },
  ];
  it("chỉ lấy duyet, thêm nhap khi includeDrafts, sắp theo card_id", () => {
    expect(buildClozeDistractorMap(files, false)).toEqual({ "vocab:0": ["x", "y", "z"] });
    expect(Object.keys(buildClozeDistractorMap(files, true))).toEqual(["vocab:0", "vocab:1"]);
  });
  it("dòng bỏ thành null", () => {
    const f = [{ file: "n5.csv", level: "N5", rows: [row({ bo: "1", d1: "", d2: "", d3: "", trang_thai: "duyet", ghi_chu: "x" }), row({ card_id: "vocab:2", bo: "1", d1: "", d2: "", d3: "" })] }];
    expect(buildClozeDistractorMap(f, false)).toEqual({ "vocab:1": null });
    expect(buildClozeDistractorMap(f, true)).toEqual({ "vocab:1": null, "vocab:2": null });
  });
});

describe("clozeCandidates", () => {
  const withEx = (i: number) => ({ ...vocab[i - 1], example_ja: examples.get(`vocab:${i}`)?.ja });
  it("cùng cấp, cùng dạng đuôi, khác cách đọc, không kanji ngoài cấp, bỏ trùng", () => {
    const words = clozeCandidates(withEx(1), vocab, kanji).map((c) => c.word);
    expect(words).toEqual(expect.arrayContaining(["おいしい", "まずい", "かわいい", "高い"]));
    expect(words).not.toContain("ながい");
    expect(words).not.toContain("食べる");
    expect(words).not.toContain("長い");
    expect(words).not.toContain("冷たい");
  });
  it("giới hạn số lượng và trả rỗng khi không có câu cloze", () => {
    expect(clozeCandidates(withEx(1), vocab, kanji, 2)).toHaveLength(2);
    expect(clozeCandidates({ ...vocab[1] }, vocab, kanji)).toEqual([]);
  });
});

describe("posGroup", () => {
  it("nhóm từ loại chính", () => {
    expect(posGroup(["adj-i"])).toBe("adj-i");
    expect(posGroup(["adj-ix"])).toBe("adj-i");
    expect(posGroup(["adj-na", "n"])).toBe("adj-na");
    expect(posGroup(["v1", "vt"])).toBe("verb");
    expect(posGroup(["v5u"])).toBe("verb");
    expect(posGroup(["vs-i"])).toBe("verb");
    expect(posGroup(["n", "vs"])).toBe("noun");
    expect(posGroup(["vs"])).toBe("verb");
    expect(posGroup(["n", "adv"])).toBe("adv");
    expect(posGroup(["n-adv", "n"])).toBe("noun-time");
    expect(posGroup(["num", "n"])).toBe("counter");
    expect(posGroup(["pn"])).toBe("pron");
    expect(posGroup(["int"])).toBe("int");
    expect(posGroup(["conj"])).toBe("conj");
    expect(posGroup(["prt"])).toBe("prt");
    expect(posGroup(["n"])).toBe("noun");
    expect(posGroup([])).toBe("other");
    expect(posGroup(undefined)).toBe("other");
  });
});

describe("clozeCandidates theo từ loại", () => {
  const ex = new Map([["vocab:50", { ja: "これは ほんです。" }]]);
  const w = (i: number, word: string, reading: string, group: string) => ({ ...v(i, word, reading), group });
  const list = [w(50, "ほん", "ほん", "noun"), w(51, "いえ", "いえ", "noun"), w(52, "あれ", "あれ", "pron"), w(53, "さあ", "さあ", "int"), w(54, "ひとり", "ひとり", "counter"), w(55, "すこし", "すこし", "adv"), w(56, "ねこ", "ねこ", "noun")];
  const target = { ...list[0], example_ja: ex.get("vocab:50")!.ja };
  it("từ đích là danh từ: chỉ nhận danh từ (không số đếm, phó từ, đại từ)", () => {
    expect(clozeCandidates(target, list, kanji, 10).map((x) => x.word).sort()).toEqual(["いえ", "ねこ"]);
  });
  it("nhóm khác (đuôi): cùng nhóm trước, loại đại từ/thán từ, nhóm khác sau", () => {
    const t = { ...target, group: "other" };
    const l = [{ ...list[0], group: "other" }, w(60, "ふた", "ふた", "other"), ...list.slice(1)];
    const c = clozeCandidates(t, l, kanji, 10);
    expect(c.map((x) => x.word).sort()).toEqual(["いえ", "ねこ", "ひとり", "ふた", "すこし"].sort());
    expect(c[0]).toMatchObject({ word: "ふた", same: true });
    expect(c.slice(1).every((x) => !x.same)).toBe(true);
  });
  it("đáp án cùng nhóm bị loại trừ thì vẫn nhận ứng viên cùng nhóm", () => {
    const t = { ...list[2], example_ja: "それは あれです。" };
    expect(clozeCandidates(t, [...list, w(57, "これ", "これ", "pron")], kanji, 10).some((x) => x.word === "これ")).toBe(true);
  });
});

describe("clozeOf", () => {
  it("trả câu đục lỗ", () => expect(clozeOf({ word: "長い", example_ja: "この 川[かわ]は 長[なが]いです。" })?.sentence).toBe("この 川[かわ]は ＿＿です。"));
  it("null khi không khớp", () => expect(clozeOf({ word: "高い", example_ja: "この 川[かわ]は 長[なが]いです。" })).toBeNull());
});
