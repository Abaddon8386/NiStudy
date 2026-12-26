import { describe, expect, it } from "vitest";
import type { StorageLike } from "@/lib/mock-test/storage";
import {
  parseMistake,
  MISTAKES_MAX,
  addMistakes,
  loadMistakes,
  mistakeFromGrammar,
  mistakeFromMock,
  mistakeFromQuiz,
  mistakesKey,
  pickSession,
  recordReview,
  saveMistakes,
  type MistakeInput,
} from "./index";
import type { MockQuestion } from "@/lib/mock-test/types";

const input = (id: string): MistakeInput => ({
  id,
  source: "quiz",
  instruction: "Từ này nghĩa là gì?",
  stem: "日本",
  stemKind: "ja",
  stemNote: null,
  context: null,
  options: ["a", "b", "c", "d"],
  optionsLang: "vi",
  correct: 1,
  explain: null,
  translation: null,
  href: "/trac-nghiem",
  hrefLabel: "Làm trắc nghiệm",
});

function fakeStorage(): StorageLike & { m: Map<string, string> } {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

describe("addMistakes", () => {
  it("cùng id không nhân bản: tăng số lần sai, đặt lại chuỗi đúng", () => {
    let l = addMistakes([], [input("a")], 1);
    l = recordReview(l, "a", true, 2).list;
    expect(l[0].streak).toBe(1);
    l = addMistakes(l, [input("a")], 3);
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ wrongCount: 2, streak: 0, wrongAt: 3, reviewedAt: 2 });
  });
  it("trần 100: bỏ mục sai cũ nhất", () => {
    let l = addMistakes([], Array.from({ length: MISTAKES_MAX }, (_, i) => input(`m${i}`)), 10);
    l = addMistakes(l, [input("m0")], 50); // m0 mới sai lại, không còn là cũ nhất
    l = addMistakes(l, [input("moi")], 60);
    expect(l).toHaveLength(MISTAKES_MAX);
    expect(l.some((m) => m.id === "moi")).toBe(true);
    expect(l.some((m) => m.id === "m0")).toBe(true);
    expect(l.some((m) => m.id === "m1")).toBe(false);
  });
});

describe("recordReview", () => {
  it("đúng 2 lần liên tiếp thì gỡ", () => {
    let l = addMistakes([], [input("a")], 1);
    const r1 = recordReview(l, "a", true, 2);
    expect(r1.removed).toBe(false);
    const r2 = recordReview(r1.list, "a", true, 3);
    expect(r2.removed).toBe(true);
    expect(r2.list).toHaveLength(0);
    l = r1.list;
  });
  it("sai ở giữa thì chuỗi về 0 và đếm lại", () => {
    let l = addMistakes([], [input("a")], 1);
    l = recordReview(l, "a", true, 2).list;
    l = recordReview(l, "a", false, 3).list;
    expect(l[0]).toMatchObject({ streak: 0, wrongCount: 2 });
    expect(recordReview(l, "a", true, 4).removed).toBe(false);
  });
  it("id không có thì giữ nguyên", () => {
    const l = addMistakes([], [input("a")], 1);
    expect(recordReview(l, "x", true, 2)).toEqual({ list: l, removed: false });
  });
});

describe("pickSession", () => {
  it("sai nhiều trước, rồi lâu chưa ôn; tối đa 10", () => {
    let l = addMistakes([], Array.from({ length: 14 }, (_, i) => input(`m${i}`)), 100);
    l = addMistakes(l, [input("m3"), input("m3")], 200); // m3 sai 3 lần
    l = recordReview(l, "m5", true, 300).list; // m5 vừa ôn
    const s = pickSession(l);
    expect(s).toHaveLength(10);
    expect(s[0].id).toBe("m3");
    expect(s.map((m) => m.id)).not.toContain("m5");
  });
});

describe("lưu trữ", () => {
  it("vòng lưu/đọc, bỏ mục hỏng, rỗng thì xóa khóa", () => {
    const st = fakeStorage();
    const l = addMistakes([], [input("a"), input("b")], 1);
    saveMistakes(st, "u1", l);
    expect(loadMistakes(st, "u1")).toEqual(l);
    expect(loadMistakes(st, "u2")).toEqual([]);
    st.m.set(mistakesKey("u3"), JSON.stringify([{ id: "x" }, l[0]]));
    expect(loadMistakes(st, "u3")).toHaveLength(1);
    st.m.set(mistakesKey("u4"), "{hỏng");
    expect(loadMistakes(st, "u4")).toEqual([]);
    saveMistakes(st, "u1", []);
    expect(st.m.has(mistakesKey("u1"))).toBe(false);
    expect(loadMistakes(null, "u1")).toEqual([]);
  });
});

describe("saveMistakes khi hết dung lượng", () => {
  const big = (id: string): MistakeInput => ({ ...input(id), context: "x".repeat(100) });
  function quotaStorage(limit: number) {
    const m = new Map<string, string>();
    const st: StorageLike = {
      getItem: (k) => m.get(k) ?? null,
      setItem: (k, v) => {
        if (v.length > limit) throw new DOMException("full", "QuotaExceededError");
        m.set(k, v);
      },
      removeItem: (k) => void m.delete(k),
    };
    return { m, st };
  }
  it("bỏ đoạn văn mục cũ trước, giữ đủ mục", () => {
    const l = addMistakes([], [big("a"), big("b"), big("c")], 1).map((m, i) => ({ ...m, wrongAt: i }));
    const full = JSON.stringify(l).length;
    const { m, st } = quotaStorage(full - 150);
    expect(saveMistakes(st, "u", l)).toBe(true);
    const saved = JSON.parse(m.get(mistakesKey("u"))!) as { id: string; context: string | null }[];
    expect(saved.map((x) => x.id)).toEqual(["a", "b", "c"]);
    expect(saved[0].context).toBeNull();
    expect(saved[2].context).not.toBeNull();
  });
  it("vẫn không đủ thì bỏ dần mục cũ nhất; không ghi được gì thì false", () => {
    const l = addMistakes([], [big("a"), big("b"), big("c")], 1).map((m, i) => ({ ...m, wrongAt: i }));
    const one = JSON.stringify([{ ...l[2], context: null }]).length;
    const { m, st } = quotaStorage(one + 2);
    expect(saveMistakes(st, "u", l)).toBe(true);
    expect((JSON.parse(m.get(mistakesKey("u"))!) as { id: string }[]).map((x) => x.id)).toEqual(["c"]);
    expect(saveMistakes(quotaStorage(5).st, "u", l)).toBe(false);
  });
});

describe("adapters", () => {
  it("mock: cùng câu ở hai đề (seed khác) cho cùng id nên chỉ một mục", () => {
    const q = { id: "g:p1:0", section: "grammar", groupId: null, kind: "grammar-cloze", instruction: "i", stem: "s", stemNote: null, options: ["a", "b"], optionsLang: "ja", correct: 0, explain: null, translation: null } as MockQuestion;
    const l = addMistakes(addMistakes([], [mistakeFromMock(q)!], 1), [mistakeFromMock({ ...q, options: ["b", "a"], correct: 1 })!], 2);
    expect(l).toHaveLength(1);
    expect(l[0].wrongCount).toBe(2);
  });
  it("quiz: id theo thẻ và dạng câu", () => {
    const m = mistakeFromQuiz({
      cardId: "vocab:1",
      type: "vocab-meaning",
      prompt: "日本",
      promptReading: "にほん",
      promptIsJapanese: true,
      optionsAreJapanese: false,
      options: ["a", "b"],
      correctIndex: 1,
    });
    expect(m).toMatchObject({ id: "quiz:vocab:1:vocab-meaning", stemKind: "ja", optionsLang: "vi", correct: 1, stemNote: "にほん" });
  });
  it("quiz nghe-chọn-nghĩa không vào ôn lỗi sai (stem lộ chữ và cách đọc)", () => {
    expect(
      mistakeFromQuiz({ cardId: "vocab:1", type: "listen-meaning", prompt: "日本", promptReading: "にほん", promptIsJapanese: true, optionsAreJapanese: false, options: ["a", "b"], correctIndex: 1 }),
    ).toBeNull();
  });
  it("parseMistake: chỉ nhận href nội bộ, bỏ mục có href ngoài", () => {
    const base = { ...addMistakes([], [input("a")], 1)[0] };
    for (const href of ["//evil.example/x", "https://evil.example", "javascript:alert(1)", "/\\evil.example", "trac-nghiem"]) {
      expect(parseMistake({ ...base, href })).toBeNull();
    }
    expect(parseMistake({ ...base, href: "/ngu-phap/p1" })?.href).toBe("/ngu-phap/p1");
  });
  it("quiz điền từ: stem là câu có chỗ trống, kiểu cloze, bản dịch làm gợi ý", () => {
    const m = mistakeFromQuiz({
      cardId: "vocab:2",
      type: "vocab-cloze",
      prompt: "私[わたし]は ＿＿です。",
      promptReading: null,
      promptIsJapanese: true,
      optionsAreJapanese: true,
      options: ["学生", "先生"],
      correctIndex: 0,
      cloze: { full: "私[わたし]は 学生[がくせい]です。", word: "学生", vi: "Tôi là sinh viên." },
    });
    expect(m).toMatchObject({ id: "quiz:vocab:2:vocab-cloze", stemKind: "cloze", stemNote: "Tôi là sinh viên.", optionsLang: "ja" });
    expect(parseMistake(JSON.parse(JSON.stringify({ ...m, wrongAt: 1, reviewedAt: null, wrongCount: 1, streak: 0 })))).not.toBeNull();
  });
  it("quiz cloze và mock vocab-context điền fill; grammar fill là đáp án", () => {
    const q = mistakeFromQuiz({
      cardId: "vocab:2", type: "vocab-cloze", prompt: "＿＿です", promptReading: null, promptIsJapanese: true, optionsAreJapanese: true,
      options: ["学生", "先生"], correctIndex: 0, cloze: { full: "x", word: "学生", vi: "v", slotMarkup: "学生[がくせい]" },
    });
    expect(q!.fill).toBe("学生[がくせい]");
    const mq = { id: "v-m:1", section: "vocab", groupId: null, kind: "vocab-context", instruction: "i", stem: "s", stemNote: null, options: ["a", "b"], optionsLang: "ja", correct: 0, explain: null, translation: null, fill: { word: "学生", markup: "学生[がくせい]" } } as MockQuestion;
    expect(mistakeFromMock(mq)!.fill).toBe("学生[がくせい]");
    const ex = { type: "cloze" as const, prompt_ja: "わたし＿＿", answer: "は", choices: ["が", "は"], vi: "Tôi" };
    expect(mistakeFromGrammar("p1", 0, ex, ["が", "は"])!.fill).toBe("は");
  });
  it("parseMistake: bản cũ không fill vẫn đọc được; fill sai kiểu bị bỏ", () => {
    const base = { ...addMistakes([], [input("a")], 1)[0] };
    expect(parseMistake(base)).not.toBeNull();
    expect(parseMistake(base)).not.toHaveProperty("fill");
    expect(parseMistake({ ...base, fill: 5 })).not.toHaveProperty("fill");
    expect(parseMistake({ ...base, fill: "は" })?.fill).toBe("は");
    const l = addMistakes([{ ...base }], [{ ...input("a"), fill: "は" }], 9);
    expect(l[0].fill).toBe("は");
  });
  it("grammar: đáp án đúng theo thứ tự đang hiện; thiếu đáp án thì null", () => {
    const ex = { type: "cloze" as const, prompt_ja: "わたし＿＿", answer: "は", choices: ["が", "は"], vi: "Tôi" };
    expect(mistakeFromGrammar("p1", 2, ex, ["が", "は"])).toMatchObject({ id: "grammar:p1:2", correct: 1, href: "/ngu-phap/p1" });
    expect(mistakeFromGrammar("p1", 2, ex, ["が", "を"])).toBeNull();
  });
  it("mock: bỏ câu nghe; câu đọc cần đoạn văn", () => {
    const q = (section: MockQuestion["section"], kind: MockQuestion["kind"]): MockQuestion => ({
      id: "x",
      section,
      groupId: "g",
      kind,
      instruction: "i",
      stem: "s",
      stemNote: null,
      options: ["a", "b"],
      optionsLang: "ja",
      correct: 0,
      explain: null,
      translation: null,
    });
    expect(mistakeFromMock(q("listening", "passage"))).toBeNull();
    expect(mistakeFromMock(q("reading", "passage"))).toBeNull();
    expect(mistakeFromMock(q("vocab", "vocab-reading"))).toMatchObject({ id: "mock:x", stemKind: "ja", href: "/on-tap" });
    expect(mistakeFromMock(q("grammar", "grammar-cloze"))).toMatchObject({ stemKind: "cloze" });
  });
});
