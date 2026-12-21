import { describe, expect, it } from "vitest";
import { buildLessons, continueTarget, lessonCardIds, lessonId, lessonProgress, nextLesson, parseLessonId, type LessonCardRef } from "./index";

const mk = (kind: string, n: number, level = "N5", offset = 0): LessonCardRef[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${kind}:${i + 1}`, kind, level, sort_order: i + offset }));

describe("buildLessons", () => {
  it("số bài = ceil(vocab / 30), mỗi loại chia đều theo thứ tự", () => {
    const cards = [...mk("vocab", 65), ...mk("kanji", 10), ...mk("grammar", 5)];
    const ls = buildLessons(cards, "N5");
    expect(ls).toHaveLength(3);
    expect(ls.map((l) => l.ids.vocab.length)).toEqual([22, 22, 21]);
    expect(ls.map((l) => l.ids.kanji.length)).toEqual([4, 3, 3]);
    expect(ls.map((l) => l.ids.grammar.length)).toEqual([2, 2, 1]);
    expect(ls[0].id).toBe("n5-1");
    // Mọi mục xuất hiện đúng một lần.
    expect(ls.flatMap(lessonCardIds)).toHaveLength(80);
    expect(new Set(ls.flatMap(lessonCardIds)).size).toBe(80);
  });

  it("giữ thứ tự sort_order rồi id, kể cả khi đầu vào xáo trộn", () => {
    const cards: LessonCardRef[] = [
      { id: "vocab:b", kind: "vocab", level: "N5", sort_order: 2 },
      { id: "vocab:c", kind: "vocab", level: "N5", sort_order: 1 },
      { id: "vocab:a", kind: "vocab", level: "N5", sort_order: 1 },
    ];
    expect(buildLessons(cards, "N5")[0].ids.vocab).toEqual(["vocab:a", "vocab:c", "vocab:b"]);
  });

  it("bài sau nhận phần sau của thứ tự", () => {
    const ls = buildLessons(mk("vocab", 60), "N5");
    expect(ls[0].ids.vocab[0]).toBe("vocab:1");
    expect(ls[0].ids.vocab.at(-1)).toBe("vocab:30");
    expect(ls[1].ids.vocab[0]).toBe("vocab:31");
  });

  it("chỉ lấy đúng cấp và đúng loại; bỏ kana và loại khác", () => {
    const cards = [...mk("vocab", 3), ...mk("vocab", 5, "N4"), ...mk("kana", 4, "N5"), { id: "kanji:x", kind: "kanji", level: null, sort_order: 0 }];
    const ls = buildLessons(cards, "N5");
    expect(ls).toHaveLength(1);
    expect(ls[0].total).toBe(3);
    expect(buildLessons(cards, "N4")[0].total).toBe(5);
  });

  it("loại rỗng không lỗi; tối thiểu 1 bài khi có thẻ; không thẻ thì không bài", () => {
    const onlyKanji = buildLessons(mk("kanji", 4), "N5");
    expect(onlyKanji).toHaveLength(1);
    expect(onlyKanji[0].ids.vocab).toEqual([]);
    expect(buildLessons(mk("vocab", 1), "N5")).toHaveLength(1);
    expect(buildLessons([], "N4")).toEqual([]);
    expect(buildLessons(mk("kana", 3), "N5")).toEqual([]);
  });

  it("bỏ id trùng", () => {
    const ls = buildLessons([...mk("vocab", 3), ...mk("vocab", 3)], "N5");
    expect(ls[0].total).toBe(3);
  });
});

describe("lessonProgress / nextLesson", () => {
  const ls = buildLessons(mk("vocab", 60), "N5");
  it("đếm mục đã học và phần trăm", () => {
    const learned = new Set(["vocab:1", "vocab:2", "vocab:3", "vocab:ghost"]);
    expect(lessonProgress(ls[0], learned)).toEqual({ done: 3, total: 30, pct: 10, complete: false });
    expect(lessonProgress(ls[1], learned).done).toBe(0);
  });
  it("nextLesson là bài đầu tiên chưa xong, null khi xong hết", () => {
    const first = new Set(ls[0].ids.vocab);
    expect(nextLesson(ls, new Set())?.number).toBe(1);
    expect(nextLesson(ls, first)?.number).toBe(2);
    expect(nextLesson(ls, new Set(ls.flatMap(lessonCardIds)))).toBeNull();
    expect(nextLesson([], new Set())).toBeNull();
  });
});

describe("parseLessonId", () => {
  it("nhận n5-3, n4-12; từ chối sai", () => {
    expect(parseLessonId("n5-3")).toEqual({ level: "N5", number: 3 });
    expect(parseLessonId("n4-12")).toEqual({ level: "N4", number: 12 });
    for (const bad of ["n3-1", "n5-0", "n5-", "n5-01", "N5-3", "n5-3x", "", null, undefined]) expect(parseLessonId(bad)).toBeNull();
    expect(lessonId("N4", 7)).toBe("n4-7");
  });
});

describe("continueTarget", () => {
  const cards = [...mk("vocab", 65), ...mk("kanji", 9), ...mk("grammar", 6)];
  const all = new Set(cards.map((c) => c.id));

  it("trỏ bài đầu tiên chưa xong kèm số mục đã học", () => {
    const first = buildLessons(cards, "N5")[0];
    const learned = new Set(lessonCardIds(first));
    const t = continueTarget(cards, learned, "N5");
    expect(t).toMatchObject({ kind: "next", level: "N5", number: 2, done: 0 });
  });

  it("đã học hết thì báo finished", () => {
    expect(continueTarget(cards, all, "N5")).toEqual({ kind: "finished", level: "N5" });
  });

  it("cấp chưa có bài thì null", () => {
    expect(continueTarget(cards, new Set(), "N4")).toBeNull();
  });
});
