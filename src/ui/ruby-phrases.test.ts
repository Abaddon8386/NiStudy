import { describe, expect, it } from "vitest";
import { joinWithSlot, splitPhrases } from "./ruby-phrases";

const phrases = (s: string) =>
  splitPhrases(s).map((i) =>
    i.kind === "space"
      ? " "
      : i.pieces.map((p) => (p.kind === "text" ? p.text : p.kind === "ruby" ? `${p.base}[${p.rt}]${p.trail}` : "_")).join(""),
  );

describe("splitPhrases", () => {
  it("tách theo khoảng trắng, giữ khoảng trắng làm dấu ngăn", () => {
    expect(phrases("わたしは グエン・ミンです。")).toEqual(["わたしは", " ", "グエン・ミンです。"]);
  });
  it("giữ ruby cùng cụm và gắn dấu câu vào ruby đứng ngay trước", () => {
    expect(phrases("ベトナムから 来[き]。")).toEqual(["ベトナムから", " ", "来[き]。"]);
    const [, , p] = splitPhrases("ベトナムから 来[き]。。");
    expect(p.kind === "phrase" && p.pieces[0]).toMatchObject({ kind: "ruby", trail: "。。" });
  });
  it("ruby và okurigana không cách trắng nằm chung cụm", () => {
    expect(phrases("来[き]ました。")).toEqual(["来[き]ました。"]);
  });
  it("chuỗi rỗng và chỉ khoảng trắng", () => {
    expect(splitPhrases("")).toEqual([]);
    expect(phrases(" ")).toEqual([" "]);
  });
});

describe("joinWithSlot", () => {
  it("ô trống dính với chữ liền kề hai phía", () => {
    const out = joinWithSlot(splitPhrases("わたしは せん"), splitPhrases("せいです。 よろしく"));
    expect(out.map((i) => (i.kind === "space" ? " " : i.pieces.length))).toEqual([1, " ", 3, " ", 1]);
  });
  it("cách trắng sát ô trống thì không nối", () => {
    const out = joinWithSlot(splitPhrases("A "), splitPhrases(" B"));
    expect(out.map((i) => (i.kind === "space" ? " " : i.pieces.length))).toEqual([1, " ", 1, " ", 1]);
  });
});
