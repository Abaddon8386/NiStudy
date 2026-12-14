import { describe, expect, it } from "vitest";
import { displayPattern } from "./pattern-display";

describe("displayPattern", () => {
  it("đổi N1/N2/N3 thành A/B/C", () => {
    expect(displayPattern("N1 は N2 です")).toBe("A は B です");
    expect(displayPattern("N1 は N2 に N3 を あげます ／ N2 は N1 に N3 を もらいます")).toBe(
      "A は B に C を あげます ／ B は A に C を もらいます",
    );
  });
  it("đổi cả khi dính liền chữ Nhật", () => {
    expect(displayPattern("N1の N2")).toBe("Aの B");
    expect(displayPattern("N1からN2まで")).toBe("AからBまで");
  });
  it("giữ nguyên N4/N5, V1/V2, N đơn và chuỗi không có placeholder", () => {
    expect(displayPattern("N4 ～ N5")).toBe("N4 ～ N5");
    expect(displayPattern("V1 から V2")).toBe("V1 から V2");
    expect(displayPattern("N の ほうが A です")).toBe("N の ほうが A です");
    expect(displayPattern("〜ですか")).toBe("〜ですか");
  });
  it("không đổi khi N1 nằm trong từ dài hơn", () => {
    expect(displayPattern("N10 hay AN1")).toBe("N10 hay AN1");
  });

  it("áp được cho văn xuôi giải thích: giữ cấp JLPT N5/N4", () => {
    expect(displayPattern("Cách dùng: N1 là N2. Bài này thuộc N5, mẫu N4 đi với N1 の N2.")).toBe(
      "Cách dùng: A là B. Bài này thuộc N5, mẫu N4 đi với A の B.",
    );
  });
});
