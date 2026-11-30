import { describe, expect, it } from "vitest";
import {
  buildListening,
  validateListeningPassage,
  validateListeningSet,
} from "../../scripts/data/lib/listening.mjs";
import { buildReading } from "../../scripts/data/lib/reading.mjs";

const kanji = new Map<string, string>([
  ["人", "N5"],
  ["名", "N5"],
  ["前", "N5"],
  ["駅", "N4"],
]);

const line = (speaker: string, n: number) => ({
  speaker,
  ja: `これは 人です。${n}`,
  ruby: `これは 人[ひと]です。${n}`,
  vi: "Đây là người.",
});

const question = (answer = 0) => ({
  prompt_ja: "この 人は だれですか。",
  prompt_ruby: "この 人[ひと]は だれですか。",
  prompt_vi: "Người này là ai?",
  choices: ["たなか", "さとう", "すずき", "やまだ"],
  choices_vi: ["Tanaka", "Sato", "Suzuki", "Yamada"],
  answer,
  explain_vi: "Nghe câu đầu.",
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const listening = (over: Record<string, any> = {}): any => ({
  id: "nghe-n5-test",
  level: "N5",
  order: 1,
  title: "Thử",
  title_ja: "わたしの 名前",
  title_ruby: "わたしの 名前[なまえ]",
  topic: "thử",
  scene_vi: "Hai người nói chuyện.",
  speakers: [
    { id: "a", name: "てんいん", name_vi: "Nhân viên" },
    { id: "b", name: "ミン", name_vi: "Minh" },
  ],
  paragraphs: [
    [line("a", 1), line("b", 2), line("a", 3)],
    [line("b", 4), line("a", 5), line("b", 6)],
  ],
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
  validateListeningPassage(p, dir, file, kanji);

describe("validateListeningPassage", () => {
  it("chấp nhận bài hợp lệ", () => {
    expect(errs(listening())).toEqual([]);
  });

  it("từ chối speaker không có trong speakers", () => {
    const p = listening();
    p.paragraphs[0][0].speaker = "z";
    expect(errs(p).join("\n")).toMatch(/speaker "z" không thuộc speakers/);
  });

  it("từ chối người nói không có câu", () => {
    const p = listening({
      speakers: [
        { id: "a", name: "てんいん", name_vi: "Nhân viên" },
        { id: "b", name: "ミン", name_vi: "Minh" },
        { id: "c", name: "さくら", name_vi: "Sakura" },
      ],
    });
    expect(errs(p).join("\n")).toMatch(/"c" không có câu nào/);
  });

  it("từ chối tên chứa kanji", () => {
    const p = listening();
    p.speakers[0].name = "店員";
    expect(errs(p).join("\n")).toMatch(/name không được chứa kanji/);
  });

  it("từ chối thiếu scene_vi", () => {
    const p = listening();
    delete p.scene_vi;
    expect(errs(p).join("\n")).toMatch(/thiếu khóa "scene_vi"/);
    expect(errs(listening({ scene_vi: " " })).join("\n")).toMatch(/scene_vi rỗng/);
  });

  it("từ chối số người nói ngoài 2–3 và id người nói trùng", () => {
    expect(
      errs(listening({ speakers: [{ id: "a", name: "ミン", name_vi: "M" }] })).join("\n"),
    ).toMatch(/2–3 người/);
    const p = listening();
    p.speakers[1].id = "a";
    expect(errs(p).join("\n")).toMatch(/id "a" trùng/);
  });

  it("từ chối quá ít câu hoặc quá nhiều câu", () => {
    const few = listening({ paragraphs: [[line("a", 1), line("b", 2)]] });
    expect(errs(few).join("\n")).toMatch(/tổng số câu 2 ngoài khoảng 6–14/);
    const many = listening({
      paragraphs: [Array.from({ length: 15 }, (_, i) => line(i % 2 ? "a" : "b", i))],
    });
    expect(errs(many).join("\n")).toMatch(/ngoài khoảng 6–14/);
  });

  it("id phải có tiền tố nghe- và khớp tên file", () => {
    expect(errs(listening({ id: "n5-test" })).join("\n")).toMatch(/id phải là "nghe-n5-test"/);
    expect(errs(listening(), "n5/01-khac.json").join("\n")).toMatch(/id phải là "nghe-n5-khac"/);
  });

  it("dùng luật chung của bài đọc (kanji ngoài cấp)", () => {
    const p = listening();
    p.paragraphs[0][0] = { speaker: "a", ja: "駅です。", ruby: "駅[えき]です。", vi: "Ga." };
    expect(errs(p).join("\n")).toMatch(/kanji ngoài cấp N5: 駅/);
  });
});

describe("validateListeningSet", () => {
  const file = (data: unknown, name = "n5/01-test.json") => ({ file: name, dirLevel: "N5", data });

  it("chấp nhận bộ hợp lệ", () => {
    expect(validateListeningSet([file(listening())], kanji, [])).toEqual([]);
  });

  it("từ chối id trùng bài đọc", () => {
    const e = validateListeningSet([file(listening())], kanji, ["nghe-n5-test"]);
    expect(e.join("\n")).toMatch(/trùng với bài đọc/);
  });

  it("từ chối id và order trùng trong bài nghe", () => {
    const e = validateListeningSet([file(listening()), file(listening())], kanji);
    expect(e.join("\n")).toMatch(/trùng/);
  });
});

describe("buildListening / buildReading", () => {
  it("bài nghe có kind, scene_vi, speakers; published theo trang_thai", () => {
    const files = [{ file: "n5/01-test.json", dirLevel: "N5", data: listening() }];
    const [draft] = buildListening(files, true);
    expect(draft).toMatchObject({
      id: "nghe-n5-test",
      kind: "listening",
      scene_vi: "Hai người nói chuyện.",
      sort: 1,
      published: true,
    });
    expect(draft.speakers).toHaveLength(2);
    expect(buildListening(files, false)[0].published).toBe(false);
  });

  it("bài đọc build kind reading, scene_vi null, speakers rỗng", () => {
    const reading = {
      id: "n5-test",
      level: "N5",
      order: 1,
      title: "t",
      title_ja: "t",
      title_ruby: "t",
      topic: "t",
      paragraphs: [],
      glossary: [],
      questions: [],
      trang_thai: "duyet",
      nguoi_bien_soan: "x",
    };
    const [row] = buildReading([{ file: "n5/01-test.json", dirLevel: "N5", data: reading }], false);
    expect(row).toMatchObject({ kind: "reading", scene_vi: null, speakers: [], published: true });
  });
});
