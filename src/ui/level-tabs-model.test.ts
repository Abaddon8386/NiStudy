import { describe, expect, it } from "vitest";
import { heroProgressText, levelTabCaption } from "./level-tabs-model";

describe("levelTabCaption", () => {
  it("đang tải thì không có dòng phụ", () => expect(levelTabCaption("N5", undefined, null)).toBeNull());
  it("chỉ số bài khi không biết số đã học", () => expect(levelTabCaption("N5", 69, null)).toBe("69 bài"));
  it("thêm số đã học khi > 0", () => expect(levelTabCaption("N5", 69, 3)).toBe("69 bài · đã học 3"));
  it("đã học 0 thì không ghi", () => expect(levelTabCaption("N5", 69, 0)).toBe("69 bài"));
  it("N4 chưa có bài", () => expect(levelTabCaption("N4", 0, null)).toBe("Sắp có"));
  it("N5 rỗng không ghi gì", () => expect(levelTabCaption("N5", 0, null)).toBeNull());
});

describe("heroProgressText", () => {
  it("có nhãn cấp", () => expect(heroProgressText(1, 20, "N5")).toBe("N5 · 1/20 bài"));
  it("không nhãn", () => expect(heroProgressText(1, 20)).toBe("1/20 bài"));
});
