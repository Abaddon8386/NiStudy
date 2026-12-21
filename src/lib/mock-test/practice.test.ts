import { describe, expect, it } from "vitest";
import type { ReadingPassage } from "@/lib/learning/reading";
import { buildPracticeTest, practiceLabel, PRACTICE_QUESTIONS, type MockSource } from "./index";

const KANJI = ["日本", "学生", "先生", "友達", "電話", "会社", "図書館", "天気", "毎日", "今日", "来年", "病院"];
const vocab = Array.from({ length: 40 }, (_, i) => ({
  id: `vocab:${i}`,
  word: i < KANJI.length ? KANJI[i] : `かな${i}`,
  reading: `よみ${i}あ`,
  meaningVi: `nghĩa số ${i}`,
  example: i >= KANJI.length ? `これは かな${i} です。` : null,
}));
const grammar = Array.from({ length: 14 }, (_, i) => ({
  pointId: `n5-${String(i).padStart(2, "0")}`,
  title: `Điểm ${i}`,
  exercises: [{ type: "cloze" as const, prompt_ja: `わたし＿＿がくせい${i}`, answer: "は", choices: ["は", "が", "を", "に"], vi: "Tôi" }],
}));
const passage = (id: string, kind: "reading" | "listening"): ReadingPassage => ({
  id,
  kind,
  level: "N5",
  sort: 1,
  title: id,
  titleJa: id,
  titleRuby: id,
  topic: "t",
  speakers: [],
  sceneVi: null,
  paragraphs: [[{ ja: "私は学生です。", ruby: "私[わたし]は学生[がくせい]です。", vi: "Tôi", speaker: "a" }]],
  glossary: [],
  questions: [0, 1, 2].map((q) => ({
    prompt_ja: `しつもん${q}`,
    prompt_ruby: `しつもん${q}`,
    prompt_vi: `Câu ${q}`,
    choices: ["いち", "に", "さん", "よん"],
    choices_vi: ["1", "2", "3", "4"],
    answer: q,
    explain_vi: "gt",
  })),
});
const source: MockSource = {
  vocab,
  grammar,
  readings: [passage("r1", "reading"), passage("r2", "reading")],
  listenings: [passage("l1", "listening"), passage("l2", "listening")],
};

describe("buildPracticeTest", () => {
  it("từ vựng: đúng 10 câu (4 đọc + 3 nghĩa + 3 ngữ cảnh), một phần duy nhất", () => {
    const t = buildPracticeTest("N5", "luyen-1", source, "vocab");
    expect(t.sections).toHaveLength(1);
    const qs = t.sections[0].questions;
    expect(qs).toHaveLength(PRACTICE_QUESTIONS);
    expect(qs.filter((q) => q.kind === "vocab-reading")).toHaveLength(4);
    expect(qs.filter((q) => q.kind === "vocab-meaning")).toHaveLength(3);
    expect(qs.filter((q) => q.kind === "vocab-context")).toHaveLength(3);
    expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
  });
  it("ngữ pháp: 10 câu, mỗi điểm một câu", () => {
    const qs = buildPracticeTest("N5", "luyen-2", source, "grammar").sections[0].questions;
    expect(qs).toHaveLength(10);
    expect(new Set(qs.map((q) => q.id.split(":")[1])).size).toBe(10);
  });
  it("đọc/nghe: đúng 1 bài", () => {
    for (const s of ["reading", "listening"] as const) {
      const sec = buildPracticeTest("N5", "luyen-3", source, s).sections[0];
      expect(sec.passages).toHaveLength(1);
      expect(sec.questions).toHaveLength(3);
      expect(sec.questions.every((q) => q.groupId === sec.passages[0].id)).toBe(true);
    }
  });
  it("cùng seed cho cùng bài; seed khác cho bài khác; thiếu nội dung không lỗi", () => {
    const a = buildPracticeTest("N5", "x", source, "grammar");
    expect(buildPracticeTest("N5", "x", source, "grammar")).toEqual(a);
    expect(buildPracticeTest("N5", "y", source, "grammar")).not.toEqual(a);
    expect(buildPracticeTest("N5", "x", { ...source, grammar: [] }, "grammar").sections[0].questions).toEqual([]);
  });
  it("nhãn nút theo phần", () => {
    expect(practiceLabel("vocab")).toBe("Luyện 10 câu phần yếu");
    expect(practiceLabel("grammar")).toBe("Luyện 10 câu phần yếu");
    expect(practiceLabel("reading")).toBe("Luyện 1 bài phần yếu");
  });
});
