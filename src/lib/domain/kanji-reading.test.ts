import { describe, expect, it } from "vitest";
import { formatKanjiReadings } from "./kanji-reading";

const texts = (a: string[]) => formatKanjiReadings(a).map((x) => x.text);

describe("formatKanjiReadings", () => {
  it("bỏ gạch nối tiền tố/hậu tố", () => {
    expect(texts(["-び", "-か", "ひと-"])).toEqual(["び", "か", "ひと"]);
  });
  it("tách okurigana sau dấu chấm", () => {
    expect(formatKanjiReadings(["ひと.つ"])).toEqual([{ stem: "ひと", okuri: "つ", text: "ひと(つ)" }]);
    expect(texts(["-あ.げる", "つか.い-"])).toEqual(["あ(げる)", "つか(い)"]);
  });
  it("gộp gốc trơn khi đã có dạng có okurigana, và bỏ trùng", () => {
    expect(texts(["ひと-", "ひと.つ", "ひと.つ"])).toEqual(["ひと(つ)"]);
    expect(texts(["ひと-", "ふた.つ"])).toEqual(["ひと", "ふた(つ)"]);
  });
  it("âm On katakana và mục rỗng", () => {
    expect(texts(["ジ", "ツ", "", "-", "."])).toEqual(["ジ", "ツ"]);
    expect(formatKanjiReadings([])).toEqual([]);
  });
});
