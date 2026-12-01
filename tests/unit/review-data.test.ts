import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { approvedNote, countItems, listItems, ReviewError, updateItem } from "../../scripts/data/lib/review.mjs";

const TODAY = "01/12/2026";
const DRAFT = "nháp tự động, chờ tác giả duyệt";

const KANJI_CSV =
  "card_id,level,han_viet_main,meaning_vi,ghi_chu,nguoi_bien_soan,trang_thai\n" +
  `kanji:本,N5,Bản,sách; gốc,căn bản,"âm Hán Việt chính: tác giả, duyệt 18/11/2026; nghĩa: ${DRAFT}",nhap\n` +
  `kanji:長,N5,Trường,dài,,"âm Hán Việt chính: tác giả, duyệt 18/11/2026; nghĩa: ${DRAFT}",nhap\n` +
  `kanji:日,N5,Nhật,ngày,,tác giả duyệt 01/11/2026,duyet\n`;
const VOCAB_CSV =
  "card_id,level,word,reading,meaning_vi,ghi_chu,nguoi_bien_soan,trang_thai\n" +
  `vocab:1,N5,会う,あう,gặp,,"${DRAFT}",nhap\n` +
  `vocab:2,N5,青,あお,,,"${DRAFT}",nhap\n`;

const grammarJson = (id: string, status = "nhap", crlf = false) => {
  const text = `{
  "id": "${id}",
  "level": "N5",
  "order": 1,
  "title": "～です",
  "pattern": "N1 は N2 です",
  "meaning_vi": "N1 là N2",
  "explanation": [{ "heading": "Cách dùng", "body": "Dùng để nói \\"là\\"." }],
  "notes": [],
  "examples": [{ "ja": "学生です。", "ruby": "学生[がくせい]です。", "vi": "Là học sinh." }],
  "exercises": [
    { "type": "cloze", "prompt_ja": "わたしは がくせい＿＿。", "answer": "です", "choices": ["ます", "です", "か", "を"], "vi": "Tôi là học sinh." }
  ],
  "trang_thai": "${status}",
  "nguoi_bien_soan": "${DRAFT}"
}
`;
  return crlf ? text.replace(/\n/g, "\r\n") : text;
};

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "nihongo-review-"));
  writeFileSync(join(root, "kanji.csv"), KANJI_CSV, "utf8");
  writeFileSync(join(root, "vocab.csv"), VOCAB_CSV, "utf8");
  mkdirSync(join(root, "grammar", "n5"), { recursive: true });
  writeFileSync(join(root, "grammar", "n5", "01-desu.json"), grammarJson("n5-desu"), "utf8");
  writeFileSync(join(root, "grammar", "n5", "02-crlf.json"), grammarJson("n5-crlf", "nhap", true), "utf8");
  writeFileSync(join(root, "grammar", "n5", "03-dup.json"), grammarJson("n5-dup").replace(/\n\}\n$/, `,\n  "trang_thai": "nhap"\n}\n`), "utf8");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const read = (rel: string) => readFileSync(join(root, rel), "utf8");

describe("liệt kê", () => {
  it("CSV và JSON, kèm đếm", () => {
    const k = listItems(root, "kanji");
    expect(k.map((i) => i.id)).toEqual(["kanji:本", "kanji:長", "kanji:日"]);
    expect(k[0].status).toBe("nhap");
    expect(k[0].fields?.meaning_vi).toBe("sách; gốc");
    const g = listItems(root, "grammar");
    expect(g.map((i) => i.id).sort()).toEqual(["n5-crlf", "n5-desu", "n5-dup"]);
    expect(g.find((i) => i.id === "n5-desu")?.file).toBe("data/vi/grammar/n5/01-desu.json");
    expect(countItems(root).kanji).toEqual({ total: 3, approved: 1 });
    expect(listItems(root, "reading")).toEqual([]);
  });
});

describe("CSV", () => {
  it("duyệt có sửa nghĩa: NFC, giữ thứ tự và cột khác, ghi chú đổi", () => {
    const decomposed = "sách mới"; // "sách" dạng tổ hợp
    const item = updateItem(root, "kanji", "kanji:本", { trang_thai: "duyet", meaning_vi: `  ${decomposed} `, han_viet_main: "Bản" }, TODAY);
    expect(item.status).toBe("duyet");
    const rows = listItems(root, "kanji");
    expect(rows.map((r) => r.id)).toEqual(["kanji:本", "kanji:長", "kanji:日"]);
    expect(rows[0].fields?.meaning_vi).toBe("sách mới".normalize("NFC"));
    expect(rows[0].fields?.ghi_chu).toBe("căn bản");
    expect(rows[0].fields?.nguoi_bien_soan).toBe("âm Hán Việt chính: tác giả, duyệt 18/11/2026; nghĩa: tác giả duyệt 01/12/2026");
    expect(rows[1].fields).toEqual(listItems(root, "kanji")[1].fields);
    expect(read("kanji.csv")).toContain("kanji:長,N5,Trường,dài,,");
    expect(readdirSync(root).some((f) => f.endsWith(".tmp"))).toBe(false);
  });

  it("chỉ lưu (không đổi trạng thái) giữ ghi chú nháp", () => {
    updateItem(root, "vocab", "vocab:1", { meaning_vi: "gặp gỡ" }, TODAY);
    const r = listItems(root, "vocab")[0];
    expect(r.status).toBe("nhap");
    expect(r.fields?.meaning_vi).toBe("gặp gỡ");
    expect(r.fields?.nguoi_bien_soan).toBe(DRAFT);
    expect(r.fields?.reading).toBe("あう");
  });

  it("từ chối nghĩa rỗng khi duyệt, không đổi file", () => {
    const before = read("vocab.csv");
    expect(() => updateItem(root, "vocab", "vocab:2", { trang_thai: "duyet" }, TODAY)).toThrow(ReviewError);
    expect(() => updateItem(root, "vocab", "vocab:2", { trang_thai: "duyet", meaning_vi: "  " }, TODAY)).toThrow(/trống/);
    expect(read("vocab.csv")).toBe(before);
  });

  it("id không tồn tại, loại sai, trạng thái sai, trường không cho sửa, quá dài", () => {
    const code = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return (e as ReviewError).code;
      }
      return "ok";
    };
    expect(code(() => updateItem(root, "kanji", "kanji:无", { trang_thai: "duyet" }, TODAY))).toBe("not-found");
    expect(code(() => updateItem(root, "bogus" as never, "x", {}, TODAY))).toBe("bad-input");
    expect(code(() => updateItem(root, "kanji", "kanji:本", { trang_thai: "xong" }, TODAY))).toBe("bad-input");
    expect(code(() => updateItem(root, "vocab", "vocab:1", { han_viet_main: "x" }, TODAY))).toBe("bad-input");
    expect(code(() => updateItem(root, "kanji", "kanji:本", { meaning_vi: "a".repeat(201) }, TODAY))).toBe("bad-input");
    expect(code(() => updateItem(root, "kanji", "kanji:本", { meaning_vi: "a\nb" }, TODAY))).toBe("bad-input");
  });

  it("bỏ duyệt chỉ đổi trạng thái, giữ ghi chú", () => {
    updateItem(root, "kanji", "kanji:日", { trang_thai: "nhap" }, TODAY);
    const r = listItems(root, "kanji")[2];
    expect(r.status).toBe("nhap");
    expect(r.fields?.nguoi_bien_soan).toBe("tác giả duyệt 01/11/2026");
  });

  it("giữ CRLF và BOM", () => {
    writeFileSync(join(root, "vocab.csv"), "﻿" + VOCAB_CSV.replace(/\n/g, "\r\n"), "utf8");
    updateItem(root, "vocab", "vocab:1", { trang_thai: "duyet" }, TODAY);
    const t = read("vocab.csv");
    expect(t.charCodeAt(0)).toBe(0xfeff);
    expect(t.replace(/\r\n/g, "").includes("\n")).toBe(false);
    expect(t.includes("\r\n")).toBe(true);
  });
});

describe("ghi chú duyệt", () => {
  it("thay chuỗi nháp, nối khi không có, không nối trùng", () => {
    expect(approvedNote(DRAFT, TODAY)).toBe("tác giả duyệt 01/12/2026");
    expect(approvedNote("soạn tay", TODAY)).toBe("soạn tay; tác giả duyệt 01/12/2026");
    expect(approvedNote("soạn tay; tác giả duyệt 01/12/2026", TODAY)).toBe("soạn tay; tác giả duyệt 01/12/2026");
    expect(approvedNote("", TODAY)).toBe("tác giả duyệt 01/12/2026");
  });
});

describe("JSON", () => {
  it("đổi trạng thái giữ nguyên byte phần còn lại trừ hai giá trị", () => {
    const before = read("grammar/n5/01-desu.json");
    updateItem(root, "grammar", "n5-desu", { trang_thai: "duyet" }, TODAY);
    const after = read("grammar/n5/01-desu.json");
    expect(after).toBe(before.replace('"trang_thai": "nhap"', '"trang_thai": "duyet"').replace(DRAFT, "tác giả duyệt 01/12/2026"));
    expect(JSON.parse(after).trang_thai).toBe("duyet");
    // bỏ duyệt: chỉ đổi trạng thái
    updateItem(root, "grammar", "n5-desu", { trang_thai: "nhap" }, TODAY);
    expect(read("grammar/n5/01-desu.json")).toBe(after.replace('"duyet"', '"nhap"'));
  });

  it("từ chối khi có hai trang_thai hoặc cố sửa nội dung", () => {
    const before = read("grammar/n5/03-dup.json");
    expect(() => updateItem(root, "grammar", "n5-dup", { trang_thai: "duyet" }, TODAY)).toThrow(ReviewError);
    expect(read("grammar/n5/03-dup.json")).toBe(before);
    expect(() => updateItem(root, "grammar", "n5-desu", { trang_thai: "duyet", meaning_vi: "x" }, TODAY)).toThrow(/trạng thái/);
  });

  it("giữ CRLF", () => {
    updateItem(root, "grammar", "n5-crlf", { trang_thai: "duyet" }, TODAY);
    const t = read("grammar/n5/02-crlf.json");
    expect(t.replace(/\r\n/g, "").includes("\n")).toBe(false);
    expect(t).toContain('"trang_thai": "duyet"');
  });
});
