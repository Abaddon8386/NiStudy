import { describe, expect, it } from "vitest";
import {
  buildReading,
  disallowedKanji,
  validateReadingPassage,
  validateReadingSet,
} from "../../scripts/data/lib/reading.mjs";

const kanji = new Map<string, string>([
  ["人", "N5"],
  ["名", "N5"],
  ["前", "N5"],
  ["今", "N5"],
  ["日", "N5"],
  ["来", "N5"],
  ["駅", "N4"],
]);

const sentence = (n: number) => ({
  ja: `わたしは 人です。${n}`,
  ruby: `わたしは 人[ひと]です。${n}`,
  vi: "Tôi là người.",
});

const question = (answer = 0) => ({
  prompt_ja: "この 人は だれですか。",
  prompt_ruby: "この 人[ひと]は だれですか。",
  prompt_vi: "Người này là ai?",
  choices: ["たなか", "さとう", "すずき", "やまだ"],
  choices_vi: ["Tanaka", "Sato", "Suzuki", "Yamada"],
  answer,
  explain_vi: "Câu đầu nói rõ.",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const passage = (over: Record<string, any> = {}): any => ({
  id: "n5-test",
  level: "N5",
  order: 1,
  title: "Thử",
  title_ja: "わたしの 名前",
  title_ruby: "わたしの 名前[なまえ]",
  topic: "bản thân",
  paragraphs: [[sentence(1), sentence(2)], [sentence(3), sentence(4)]],
  glossary: [
    { word: "名前", reading: "なまえ", vi: "tên" },
    { word: "人", reading: "ひと", vi: "người" },
    { word: "わたし", reading: "わたし", vi: "tôi" },
  ],
  questions: [question(0), question(1), question(2)],
  trang_thai: "nhap",
  nguoi_bien_soan: "nháp",
  ...over,
});

const errs = (p: unknown, file = "n5/01-test.json", dir = "N5") =>
  validateReadingPassage(p, dir, file, kanji);

describe("validateReadingPassage", () => {
  it("chấp nhận bài hợp lệ", () => {
    expect(errs(passage())).toEqual([]);
  });

  it("bắt ruby lệch ja", () => {
    const p = passage();
    p.paragraphs[0][0].ruby = "わたしは 本[ほん]です。1";
    expect(errs(p).join("\n")).toMatch(/paragraphs\[0\]\[0\].*không khớp ja/);
  });

  it("bắt cụm kanji thiếu [kana] trong ruby", () => {
    const p = passage();
    p.paragraphs[0][0].ruby = "わたしは 人です。1";
    expect(errs(p).join("\n")).toMatch(/cụm kanji "人" thiếu/);
  });

  it("bắt kanji vượt cấp (N4 trong bài N5) nhưng cho phép trong bài N4", () => {
    const p = passage();
    p.paragraphs[0][0] = { ja: "駅に 行きます。", ruby: "駅[えき]に 行きます。", vi: "x" };
    expect(errs(p).join("\n")).toMatch(/kanji ngoài cấp N5: 駅/);
    expect(disallowedKanji("駅", "N4", kanji)).toEqual([]);
    expect(disallowedKanji("駅", "N5", kanji)).toEqual(["駅"]);
    expect(disallowedKanji("猫", "N4", kanji)).toEqual(["猫"]);
  });

  it("bắt kanji vượt cấp trong glossary.word và prompt_ja", () => {
    const p = passage();
    p.glossary[0].word = "駅";
    p.questions[0].prompt_ja = "駅は どこですか。";
    p.questions[0].prompt_ruby = "駅[えき]は どこですか。";
    const msg = errs(p).join("\n");
    expect(msg).toMatch(/glossary\[0\].word: kanji ngoài cấp/);
    expect(msg).toMatch(/questions\[0\].prompt_ruby: kanji ngoài cấp/);
  });

  it("bắt answer ngoài 0..3", () => {
    for (const a of [4, -1, 1.5, "0"]) {
      const p = passage();
      p.questions[1].answer = a;
      expect(errs(p).join("\n")).toMatch(/questions\[1\].answer/);
    }
  });

  it("bắt choices chứa kanji, trùng nhau hoặc sai số lượng", () => {
    let p = passage();
    p.questions[0].choices[1] = "人";
    expect(errs(p).join("\n")).toMatch(/choices không được chứa kanji/);
    p = passage();
    p.questions[0].choices[1] = "たなか";
    expect(errs(p).join("\n")).toMatch(/choices có mục trùng/);
    p = passage();
    p.questions[0].choices_vi = ["a", "b", "c"];
    expect(errs(p).join("\n")).toMatch(/choices_vi phải là 4/);
  });

  it("bắt thiếu câu hỏi (cần đúng 3)", () => {
    const p = passage();
    p.questions = p.questions.slice(0, 2);
    expect(errs(p).join("\n")).toMatch(/đúng 3 câu/);
  });

  it("bắt số câu và số mục từ vựng ngoài khoảng", () => {
    let p = passage({ paragraphs: [[sentence(1), sentence(2)]] });
    expect(errs(p).join("\n")).toMatch(/tổng số câu 2 ngoài khoảng 4–10/);
    p = passage({ level: "N4", id: "n4-test" });
    expect(errs(p, "n4/01-test.json", "N4").join("\n")).toMatch(/ngoài khoảng 8–16/);
    p = passage();
    p.glossary = p.glossary.slice(0, 2);
    expect(errs(p).join("\n")).toMatch(/glossary phải có 3–10/);
  });

  it("bắt id/order không khớp tên file và level không khớp thư mục", () => {
    expect(errs(passage({ order: 2 })).join("\n")).toMatch(/không khớp tiền tố 01/);
    expect(errs(passage({ id: "n5-khac" })).join("\n")).toMatch(/id phải là "n5-test"/);
    expect(errs(passage(), "n5/01-test.json", "N4").join("\n")).toMatch(/không khớp thư mục/);
  });

  it("bắt thiếu khóa và trang_thai lạ", () => {
    const p = passage();
    delete p.topic;
    expect(errs(p)).toEqual(['thiếu khóa "topic"']);
    expect(errs(passage({ trang_thai: "xong" })).join("\n")).toMatch(/trang_thai/);
  });
});

describe("validateReadingSet", () => {
  const f = (file: string, data: unknown) => ({ file, dirLevel: "N5", data });

  it("bắt order trùng và id trùng", () => {
    const a = f("n5/01-test.json", passage());
    const b = f("n5/01-khac.json", passage({ id: "n5-khac" }));
    expect(validateReadingSet([a, b], kanji).join("\n")).toMatch(/order 1 \(N5\) trùng/);
    const c = f("n5/02-test.json", passage({ order: 2 }));
    expect(validateReadingSet([a, c], kanji).join("\n")).toMatch(/id "n5-test" trùng/);
  });

  it("bộ hợp lệ không có lỗi; file JSON hỏng được báo", () => {
    const a = f("n5/01-test.json", passage());
    const b = f("n5/02-khac.json", passage({ id: "n5-khac", order: 2 }));
    expect(validateReadingSet([a, b], kanji)).toEqual([]);
    expect(validateReadingSet([{ file: "n5/03-x.json", dirLevel: "N5", data: null, error: "JSON hỏng" }], kanji)).toEqual([
      "n5/03-x.json: JSON hỏng",
    ]);
  });
});

describe("buildReading", () => {
  it("published theo trang_thai và includeDrafts, sắp theo id, NFC", () => {
    const files = [
      { file: "n5/02-b.json", dirLevel: "N5", data: passage({ id: "n5-b", order: 2, trang_thai: "duyet" }) },
      { file: "n5/01-a.json", dirLevel: "N5", data: passage({ id: "n5-a", title: "Café" }) },
    ];
    const strict = buildReading(files, false);
    expect(strict.map((r: { id: string }) => r.id)).toEqual(["n5-a", "n5-b"]);
    expect(strict.map((r: { published: boolean }) => r.published)).toEqual([false, true]);
    expect(strict[0].title).toBe("Café");
    expect(strict[0].sort).toBe(1);
    expect(buildReading(files, true).map((r: { published: boolean }) => r.published)).toEqual([true, true]);
  });
});
