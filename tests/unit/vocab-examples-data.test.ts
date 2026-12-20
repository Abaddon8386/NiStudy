import { describe, expect, it } from "vitest";
import {
  buildVocabExampleMap,
  containsTarget,
  validateVocabExample,
  validateVocabExampleSet,
} from "../../scripts/data/lib/vocab-examples.mjs";

const kanji = new Map<string, string>([
  ["学", "N5"],
  ["校", "N5"],
  ["先", "N5"],
  ["生", "N5"],
  ["会", "N5"],
  ["駅", "N4"],
]);
const vocab = { word: "会う", reading: "あう", level: "N5" };
const row = (over: Record<string, string> = {}) => ({
  card_id: "vocab:1",
  example_ruby: "学校[がっこう]で 先生[せんせい]に 会[あ]いました。",
  example_vi: "Tôi đã gặp thầy giáo ở trường.",
  ghi_chu: "",
  nguoi_bien_soan: "test",
  trang_thai: "nhap",
  ...over,
});
const errs = (over: Record<string, string> = {}, v = vocab) => validateVocabExample(row(over), v, kanji);

describe("validateVocabExample", () => {
  it("câu hợp lệ không có lỗi", () => expect(errs()).toEqual([]));
  it("chữ Hán thiếu ruby", () => expect(errs({ example_ruby: "学校で 先生[せんせい]に 会[あ]いました。" }).join()).toMatch(/thiếu \[kana\]/));
  it("ruby không phải kana", () => expect(errs({ example_ruby: "学校[gakkou]で 会[あ]います。" }).join()).toMatch(/không phải kana/));
  it("kanji ngoài cấp bị báo, trừ chữ trong word", () => {
    expect(errs({ example_ruby: "駅[えき]で 会[あ]います。" }).join()).toMatch(/ngoài cấp N5: 駅/);
    expect(errs({ example_ruby: "駅[えき]で 会[あ]います。" }, { word: "駅", reading: "えき", level: "N5" })).toEqual([]);
    expect(errs({ example_ruby: "駅[えき]で 会[あ]います。" }, { ...vocab, level: "N4" })).toEqual([]);
  });
  it("câu phải chứa từ đích", () => expect(errs({ example_ruby: "学校[がっこう]に 行[い]きます。" }).join()).toMatch(/từ đích/));
  it("phải kết thúc bằng dấu câu", () => expect(errs({ example_ruby: "学校[がっこう]で 会[あ]います" }).join()).toMatch(/kết thúc/));
  it("độ dài và bản dịch", () => {
    expect(errs({ example_ruby: "会う。" }).join()).toMatch(/độ dài/);
    expect(errs({ example_vi: "" }).join()).toMatch(/example_vi rỗng/);
    expect(errs({ example_vi: "x".repeat(121) }).join()).toMatch(/tối đa 120/);
  });
  it("trang_thai và người soạn", () => {
    expect(errs({ trang_thai: "ok" }).join()).toMatch(/trang_thai/);
    expect(errs({ nguoi_bien_soan: "" }).join()).toMatch(/nguoi_bien_soan/);
  });
});

describe("containsTarget", () => {
  it("khớp word, reading hoặc thân từ", () => {
    expect(containsTarget("先生に 会います。", "会う", "あう")).toBe(true);
    expect(containsTarget("あした あいます。", "会う", "あう")).toBe(false);
    expect(containsTarget("まどを 開けます。", "開ける", "あける")).toBe(true);
    expect(containsTarget("たべます。", "あ", "あ")).toBe(false);
  });

  it("động từ viết toàn kana được chia (ます/て/た)", () => {
    expect(containsTarget("でんわを かけます。", "かける", "かける")).toBe(true);
    expect(containsTarget("本が あります。", "ある", "ある")).toBe(true);
    expect(containsTarget("テニスを します。", "する", "する")).toBe(true);
    expect(containsTarget("先生[せんせい]が 本[ほん]を くださいました。", "くださる", "くださる")).toBe(true);
    expect(containsTarget("先生[せんせい]は 学校[がっこう]に いらっしゃいます。", "いらっしゃる", "いらっしゃる")).toBe(true);
    expect(containsTarget("くつを はきました。", "はく", "はく")).toBe(true);
    expect(containsTarget("あめに なりました。", "なる", "なる")).toBe(true);
    expect(containsTarget("しずかです。", "する", "する")).toBe(false);
    expect(containsTarget("あさです。", "ある", "ある")).toBe(false);
  });
});

describe("validateVocabExampleSet / buildVocabExampleMap", () => {
  const list = [
    { card_id: "vocab:1", level: "N5", word: "会う", reading: "あう" },
    { card_id: "vocab:2", level: "N4", word: "会う", reading: "あう" },
  ];
  const file = (rows: ReturnType<typeof row>[], level = "N5") => ({ file: `${level.toLowerCase()}.csv`, level, rows, header: Object.keys(row()) });
  it("báo card_id lạ, trùng dòng và sai cấp", () => {
    const out = validateVocabExampleSet(
      [file([row(), row(), row({ card_id: "vocab:9" }), row({ card_id: "vocab:2" })])],
      list,
      kanji,
    );
    expect(out.some((x) => /trùng dòng/.test(x))).toBe(true);
    expect(out.some((x) => /vocab:9.*không có trong vocab/.test(x))).toBe(true);
    expect(out.some((x) => /vocab:2.*thuộc N4/.test(x))).toBe(true);
  });
  it("bỏ qua file của cấp không build", () => {
    expect(validateVocabExampleSet([file([row({ card_id: "vocab:9" })], "N4")], [list[0]], kanji)).toEqual([]);
  });
  it("chỉ đưa duyet, thêm nhap khi includeDrafts", () => {
    const f = file([row({ trang_thai: "duyet" }), row({ card_id: "vocab:3", trang_thai: "nhap" })]);
    expect([...buildVocabExampleMap([f], false).keys()]).toEqual(["vocab:1"]);
    expect([...buildVocabExampleMap([f], true).keys()]).toEqual(["vocab:1", "vocab:3"]);
  });
});
