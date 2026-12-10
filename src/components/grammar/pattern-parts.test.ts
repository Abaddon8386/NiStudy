import { describe, expect, it } from "vitest";
import { diagramFriendly, patternRows } from "./pattern-parts";

const flat = (p: string) => patternRows(p).map((r) => r.map((x) => `${x.kind}:${x.text}`));

describe("patternRows", () => {
  it("đổi N1/N2 thành A/B và tách chỗ điền với phần tiếng Nhật", () => {
    expect(flat("N1 は N2 です")).toEqual([["slot:A", "jp:は", "slot:B", "jp:です"]]);
  });
  it("giữ phần trong ngoặc làm một cụm", () => {
    expect(flat("V(thể ない, bỏ い) ければ なりません")).toEqual([["slot:V(thể ない, bỏ い)", "jp:ければ", "jp:なりません"]]);
  });
  it("tách biến thể theo ／ có khoảng trắng, giữ ／ dính liền trong cụm", () => {
    expect(flat("V ました ／ V ませんでした")).toEqual([["slot:V", "jp:ました"], ["slot:V", "jp:ませんでした"]]);
    expect(flat("これ／それ／あれ は N です")[0][0]).toBe("jp:これ／それ／あれ");
  });
  it("gộp 'Câu 1', 'Số lượng'; ＋ là nối; tách sau dấu phẩy Nhật", () => {
    expect(flat("Câu 1 から、Câu 2")).toEqual([["slot:Câu 1", "jp:から、", "slot:Câu 2"]]);
    expect(flat("N を／が Số lượng ＋ V")).toEqual([["slot:N", "jp:を／が", "slot:Số lượng", "join:＋", "slot:V"]]);
  });
  it("gộp cụm trong ngoặc vuông [Thể thường]", () => {
    expect(flat("[Thể thường] と思います")).toEqual([["slot:[Thể thường]", "jp:と思います"]]);
  });
  it("chỉ vẽ sơ đồ cho mẫu ngắn, bỏ qua bảng chia thể", () => {
    expect(diagramFriendly(patternRows("N1 は N2 です"))).toBe(true);
    expect(diagramFriendly(patternRows("Nhóm I: 書く→書ける ・ Nhóm II: 食べる→食べられる"))).toBe(false);
    expect(diagramFriendly(patternRows("V(thể mệnh lệnh) ／ V(thể từ điển) な"))).toBe(false);
  });
});
