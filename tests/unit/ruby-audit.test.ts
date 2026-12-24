import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  addPair,
  buildTable,
  checkRuby,
  collectVocabExampleRuby,
  tokenizeRuby,
  variants,
} from "../../scripts/data/lib/ruby-audit.mjs";

const dict = new Map<string, Set<string>>();
addPair(dict, "学校", "がっこう");
addPair(dict, "食べる", "たべる");
addPair(dict, "何", "なに");
const kanji = new Map<string, Set<string>>([
  ["学", new Set(["がく", "まな"])],
  ["校", new Set(["こう"])],
  ["何", new Set(["か", "なに", "なん"])],
  ["食", new Set(["しょく", "た", "く"])],
]);
const ctx = { dict, kanji, table: buildTable() };
const status = (s: string) => checkRuby(s, ctx).map((r) => r.status);

describe("ruby-audit", () => {
  it("tách ruby", () => {
    expect(tokenizeRuby("今[いま]ね")).toEqual([{ base: "今", rt: "いま" }, { text: "ね" }]);
  });
  it("bắt số đếm kana sai biến âm", () => {
    expect(status("何[なん]はく します")).toEqual(["A"]);
    expect(status("何[なん]ぱく します")).toEqual(["ok"]);
  });
  it("ghép cụm liền nhau và biến âm", () => {
    expect(status("学[がっ]校[こう]")).toEqual(["ok"]);
    expect(status("学校[がくこう]")).toEqual(["A"]);
    expect(variants("かい").has("がい")).toBe(true);
  });
  it("okurigana", () => {
    expect(status("食[た]べる")).toEqual(["ok"]);
    expect(status("食[の]べる")).toEqual(["A"]);
  });
  it("số đếm chữ kanji theo bảng", () => {
    expect(status("何[なん]階[かい]")).toContain("A");
    expect(status("三階[さんがい]")).toEqual(["ok"]);
  });
});

describe("collectVocabExampleRuby", () => {
  it("đọc cột example_ruby của CSV, bỏ dòng không có ruby, ghi dòng và card_id", () => {
    const dir = mkdtempSync(join(tmpdir(), "vex-"));
    writeFileSync(
      join(dir, "n5.csv"),
      'card_id,example_ruby,example_vi,ghi_chu,nguoi_bien_soan,trang_thai\nvocab:1,"今日[きょう]は 雨[あめ]です。, ok",Hôm nay mưa.,,,duyet\nvocab:2,ありがとう。,Cảm ơn.,,,duyet\n',
    );
    writeFileSync(join(dir, "ghi-chu.txt"), "bỏ qua");
    const got = collectVocabExampleRuby(dir);
    expect(got).toEqual([
      { file: "vocab-examples/n5.csv", line: 2, path: "vocab:1", text: "今日[きょう]は 雨[あめ]です。, ok" },
    ]);
    rmSync(dir, { recursive: true });
  });
  it("thư mục không tồn tại thì trả rỗng", () => {
    expect(collectVocabExampleRuby("/khong/co/thu/muc")).toEqual([]);
  });
});
