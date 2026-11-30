import { describe, expect, it } from "vitest";
import {
  buildKaiwa,
  validateKaiwaScript,
  validateKaiwaSet,
} from "../../scripts/data/lib/kaiwa.mjs";

const kanji = new Map<string, string>([
  ["茶", "N5"],
  ["人", "N5"],
  ["駅", "N4"],
]);

const pTurn = (n = 1) => ({
  speaker: "p",
  ja: `いらっしゃいませ。${n}`,
  ruby: `いらっしゃいませ。${n}`,
  vi: "Xin mời.",
});

const opt = (ja: string, correct: boolean, ruby = ja) => ({
  ja,
  ruby,
  vi: "Nghĩa.",
  correct,
  feedback_vi: "Giải thích.",
});

const uTurn = (n = 1) => ({
  speaker: "u",
  options: [
    opt(`この お茶を ください。${n}`, true, `この お茶[ちゃ]を ください。${n}`),
    opt(`この お茶が ください。${n}`, false, `この お茶[ちゃ]が ください。${n}`),
    opt(`さようなら。${n}`, false),
  ],
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const script = (over: Record<string, any> = {}): any => ({
  id: "kaiwa-n5-test",
  level: "N5",
  order: 1,
  title: "Thử",
  title_ja: "お茶",
  title_ruby: "お茶[ちゃ]",
  scene_vi: "Bạn mua đồ uống.",
  role_vi: "Bạn là khách hàng.",
  speakers: [
    { id: "p", name: "てんいん", name_vi: "Nhân viên" },
    { id: "u", name: "あなた", name_vi: "Bạn" },
  ],
  turns: [pTurn(1), uTurn(1), pTurn(2), uTurn(2), pTurn(3), uTurn(3)],
  trang_thai: "nhap",
  nguoi_bien_soan: "nháp",
  ...over,
});

const errs = (p: unknown, file = "n5/01-test.json", dir = "N5") =>
  validateKaiwaScript(p, dir, file, kanji);

describe("validateKaiwaScript", () => {
  it("chấp nhận kịch bản hợp lệ", () => {
    expect(errs(script())).toEqual([]);
  });

  it("từ chối 0 hoặc 2 đáp án đúng", () => {
    const none = script();
    none.turns[1].options[0].correct = false;
    expect(errs(none).join("\n")).toMatch(/đúng 1 phương án correct \(có 0\)/);
    const two = script();
    two.turns[1].options[1].correct = true;
    expect(errs(two).join("\n")).toMatch(/đúng 1 phương án correct \(có 2\)/);
  });

  it("từ chối số phương án khác 3 và ja trùng nhau", () => {
    const p = script();
    p.turns[1].options.pop();
    expect(errs(p).join("\n")).toMatch(/đúng 3 phương án/);
    const q = script();
    q.turns[1].options[2] = { ...q.turns[1].options[1] };
    expect(errs(q).join("\n")).toMatch(/3 phương án ja phải khác nhau/);
  });

  it("từ chối thiếu feedback_vi", () => {
    const p = script();
    delete p.turns[1].options[0].feedback_vi;
    expect(errs(p).join("\n")).toMatch(/options\[0\]\.feedback_vi rỗng/);
  });

  it("từ chối hai lượt u liền nhau", () => {
    const p = script({ turns: [pTurn(1), uTurn(1), uTurn(2), pTurn(2), uTurn(3), pTurn(3)] });
    expect(errs(p).join("\n")).toMatch(/turns\[2\]: hai lượt u liền nhau/);
  });

  it("từ chối số lượt ngoài 6–16", () => {
    const few = script({ turns: [pTurn(1), uTurn(1), pTurn(2), uTurn(2), pTurn(3)] });
    expect(errs(few).join("\n")).toMatch(/6–16 lượt/);
    const turns = Array.from({ length: 17 }, (_, i) => (i % 2 ? uTurn(i) : pTurn(i)));
    expect(errs(script({ turns })).join("\n")).toMatch(/6–16 lượt/);
  });

  it("từ chối số lượt u ngoài 3–6", () => {
    const few = script({
      turns: [pTurn(1), uTurn(1), pTurn(2), uTurn(2), pTurn(3), pTurn(4)],
    });
    expect(errs(few).join("\n")).toMatch(/số lượt u 2 ngoài khoảng 3–6/);
    const many = script({
      turns: Array.from({ length: 14 }, (_, i) => (i % 2 ? uTurn(i) : pTurn(i))),
    });
    expect(errs(many).join("\n")).toMatch(/số lượt u 7 ngoài khoảng 3–6/);
  });

  it("từ chối speaker lạ và speakers sai", () => {
    const p = script();
    p.turns[0].speaker = "z";
    expect(errs(p).join("\n")).toMatch(/speaker "z" phải là p hoặc u/);
    const q = script();
    q.speakers[1].id = "x";
    expect(errs(q).join("\n")).toMatch(/gồm id "p".*"u"/);
    expect(errs(script({ speakers: [q.speakers[0]] })).join("\n")).toMatch(/đúng 2 người/);
  });

  it("từ chối tên có kanji và tên người học khác あなた", () => {
    const p = script();
    p.speakers[0].name = "店員";
    expect(errs(p).join("\n")).toMatch(/name không được chứa kanji/);
    const q = script();
    q.speakers[1].name = "ミン";
    expect(errs(q).join("\n")).toMatch(/phải là "あなた"/);
  });

  it("từ chối kanji vượt cấp", () => {
    const p = script();
    p.turns[0] = { speaker: "p", ja: "駅です。", ruby: "駅[えき]です。", vi: "Ga." };
    expect(errs(p).join("\n")).toMatch(/kanji ngoài cấp N5: 駅/);
    const n4 = { ...p, level: "N4", id: "kaiwa-n4-test" };
    expect(errs(n4, "n4/01-test.json", "N4").join("\n")).not.toMatch(/kanji ngoài cấp/);
  });

  it("từ chối ruby lệch và thiếu [kana]", () => {
    const p = script();
    p.turns[0].ruby = "いらっしゃいました。1";
    expect(errs(p).join("\n")).toMatch(/ruby bỏ \[\.\.\.\] không khớp ja/);
    const q = script();
    q.turns[1].options[0].ruby = "この お茶を ください。1";
    expect(errs(q).join("\n")).toMatch(/cụm kanji "茶" thiếu \[kana\]/);
  });

  it("từ chối thiếu scene_vi/role_vi và khóa", () => {
    const p = script();
    delete p.role_vi;
    expect(errs(p).join("\n")).toMatch(/thiếu khóa "role_vi"/);
    expect(errs(script({ scene_vi: " " })).join("\n")).toMatch(/scene_vi rỗng/);
  });

  it("id phải khớp level và tên file; order khớp tiền tố", () => {
    expect(errs(script({ id: "n5-test" })).join("\n")).toMatch(/id phải là "kaiwa-n5-test"/);
    expect(errs(script(), "n5/01-khac.json").join("\n")).toMatch(/id phải là "kaiwa-n5-khac"/);
    expect(errs(script({ order: 2 })).join("\n")).toMatch(/order 2 không khớp tiền tố 01/);
  });
});

describe("validateKaiwaSet", () => {
  const file = (data: unknown, name = "n5/01-test.json") => ({ file: name, dirLevel: "N5", data });

  it("chấp nhận bộ hợp lệ và bộ rỗng", () => {
    expect(validateKaiwaSet([file(script())], kanji)).toEqual([]);
    expect(validateKaiwaSet([], kanji)).toEqual([]);
  });

  it("từ chối id và order trùng", () => {
    const a = file(script());
    const b = file(script(), "n5/01-test.json");
    const e = validateKaiwaSet([a, b], kanji).join("\n");
    expect(e).toMatch(/id "kaiwa-n5-test" trùng/);
    expect(e).toMatch(/order 1 \(N5\) trùng/);
  });

  it("báo lỗi JSON không đọc được", () => {
    const e = validateKaiwaSet([{ file: "n5/02-x.json", dirLevel: "N5", data: null, error: "JSON hỏng" }], kanji);
    expect(e).toEqual(["n5/02-x.json: JSON hỏng"]);
  });
});

describe("buildKaiwa", () => {
  const f = (d: unknown) => ({ file: "n5/01-test.json", dirLevel: "N5", data: d });

  it("dựng dòng, published theo trang_thai, NFC, sắp theo id", () => {
    const a = script({ id: "kaiwa-n5-b", order: 2, trang_thai: "duyet" });
    const b = script({ title: "Thá" });
    const rows = buildKaiwa([f(a), f(b)], false);
    expect(rows.map((r) => r.id)).toEqual(["kaiwa-n5-b", "kaiwa-n5-test"]);
    expect(rows.map((r) => r.published)).toEqual([true, false]);
    expect(rows[1].title).toBe("Thá");
    expect(rows[0]).toMatchObject({ sort: 2, role_vi: "Bạn là khách hàng." });
    expect(buildKaiwa([f(b)], true)[0].published).toBe(true);
  });
});
