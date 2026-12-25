import { describe, expect, it } from "vitest";
import { buildQuiz, endingClass, findClozeSlot, type QuizCard } from "./quiz";

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("findClozeSlot", () => {
  it("slot giữ markup furigana gốc của từ đích, kể cả okurigana", () => {
    expect(findClozeSlot("大[おお]きい いぬです。", "大きい")?.slot).toBe("大[おお]きい");
  });
  it("khớp trọn cụm furigana", () => {
    expect(findClozeSlot("私[わたし]は 学生[がくせい]です。", "学生")).toEqual({ before: "私[わたし]は ", after: "です。", slot: "学生[がくせい]" });
  });
  it("từ kana", () => {
    expect(findClozeSlot("これは ほんです。", "ほん")).toEqual({ before: "これは ", after: "です。", slot: "ほん" });
  });
  it("từ có okurigana trải qua nhiều mảnh", () => {
    expect(findClozeSlot("お 酒[さけ]を 飲[の]みます。", "飲み")).toEqual({ before: "お 酒[さけ]を ", after: "ます。", slot: "飲[の]み" });
  });
  it("không khớp khi từ chỉ là một phần cụm (毎朝 với 朝)", () => {
    expect(findClozeSlot("毎朝[まいあさ]走[はし]ります。", "朝")).toBeNull();
  });
  it("không khớp khi xuất hiện hai lần", () => {
    expect(findClozeSlot("学生[がくせい]と 学生[がくせい]です。", "学生")).toBeNull();
  });
  it("từ kana không khớp giữa từ khác, khớp ở đầu cụm", () => {
    expect(findClozeSlot("へやに はいる。", "いる")).toBeNull();
    expect(findClozeSlot("そうじを します。", "そう")).toBeNull();
    expect(findClozeSlot("あるいて いきます。", "ある")).toBeNull();
    expect(findClozeSlot("ちょっと まって ください。", "ちょっと")).toEqual({ before: "", after: " まって ください。", slot: "ちょっと" });
  });
  it("động từ đã chia không khớp dạng từ điển", () => {
    expect(findClozeSlot("毎日[まいにち] 食[た]べます。", "食べる")).toBeNull();
  });
});

describe("endingClass", () => {
  it("phân loại đuôi", () => {
    expect(endingClass("高い")).toBe("i");
    expect(endingClass("食べる")).toBe("u");
    expect(endingClass("学生")).toBe("other");
  });
});

const word = (i: number, text: string, reading: string, over: Partial<QuizCard> = {}): QuizCard => ({
  id: `vocab:${i}`,
  kind: "vocab",
  level: "N5",
  text,
  reading,
  meaningVi: `nghĩa ${i}`,
  hanViet: null,
  ...over,
});

const target = word(0, "高い", "たかい", { example: { ja: "この 本[ほん]は 高[たか]いです。", vi: "Quyển sách này đắt." } });
const homophone = word(1, "鷹い", "たかい");
const pool: QuizCard[] = [
  target,
  homophone,
  word(2, "安い", "やすい"),
  word(3, "新しい", "あたらしい"),
  word(4, "古い", "ふるい"),
  word(5, "食べる", "たべる"),
  word(6, "学生", "がくせい"),
  word(7, "先生", "せんせい"),
];

// Thẻ kanji làm đủ 10 câu cho một bài; không ảnh hưởng nhiễu của từ vựng.
const kanjiFill: QuizCard[] = Array.from({ length: 12 }, (_, i) => ({
  id: `kanji:${i}`,
  kind: "kanji",
  level: "N5",
  text: `漢${i}`,
  reading: null,
  meaningVi: null,
  hanViet: `âm${i}`,
}));
const listenFill = (card: QuizCard) => [card, ...Array.from({ length: 9 }, (_, i) => word(100 + i, `語${i}`, `ご${i}`))];

function questionsFor(mode: "read" | "listen", seed: number, card: QuizCard = target, p: readonly QuizCard[] = pool) {
  const learned = mode === "read" ? [card, ...kanjiFill.slice(0, 9)] : listenFill(card);
  const r = buildQuiz(learned, [...p, ...kanjiFill, ...learned.slice(mode === "read" ? 0 : 1)], mulberry32(seed), mode);
  return r.ok ? r.questions : [];
}

describe("dạng vocab-cloze", () => {
  const cloze = Array.from({ length: 60 }, (_, s) => questionsFor("read", s)).flat().filter((q) => q.type === "vocab-cloze");

  it("xuất hiện ở chế độ đọc, câu có chỗ trống và bản dịch", () => {
    expect(cloze.length).toBeGreaterThan(0);
    for (const q of cloze) {
      expect(q.prompt).toBe("この 本[ほん]は ＿＿です。");
      expect(q.cloze).toEqual({ full: "この 本[ほん]は 高[たか]いです。", word: "高い", vi: "Quyển sách này đắt.", slotMarkup: "高[たか]い" });
      expect(q.optionsAreJapanese).toBe(true);
      expect(q.options[q.correctIndex]).toBe("高い");
      expect(new Set(q.options).size).toBe(4);
    }
  });

  it("nhiễu cùng dạng đuôi い và không có từ đồng âm", () => {
    for (const q of cloze) {
      const others = q.options.filter((o) => o !== "高い");
      expect(others).not.toContain("鷹い");
      expect(others.every((o) => endingClass(o) === "i")).toBe(true);
    }
  });

  it("thiếu nhiễu cùng đuôi thì lấy dạng khác cùng cấp", () => {
    const small = [target, word(2, "安い", "やすい"), word(5, "食べる", "たべる"), word(6, "学生", "がくせい")];
    const seen = new Set<string>();
    for (let s = 0; s < 60; s++) {
      questionsFor("read", s, target, small)
        .filter((q) => q.type === "vocab-cloze")
        .forEach((q) => q.options.forEach((o) => seen.add(o)));
    }
    expect(seen).toEqual(new Set(["高い", "安い", "食べる", "学生"]));
  });

  it("chế độ nghe không có cloze", () => {
    for (let s = 0; s < 30; s++) {
      const qs = questionsFor("listen", s);
      expect(qs.length).toBe(10);
      expect(qs.every((q) => q.type === "listen-meaning")).toBe(true);
    }
  });

  it("thẻ không có ví dụ dùng được thì không có cloze", () => {
    const noEx = { ...target, example: { ja: "毎日[まいにち] 食[た]べます。", vi: "x" } };
    for (let s = 0; s < 30; s++) {
      const qs = questionsFor("read", s, noEx);
      expect(qs.length).toBe(10);
      expect(qs.every((q) => q.type !== "vocab-cloze")).toBe(true);
    }
  });
});

describe("bộ từ nhiễu soạn sẵn (curated)", () => {
  const build = (seed: number, curated?: Record<string, string[] | null> | null) => {
    const learned = [target, ...kanjiFill.slice(0, 9)];
    const r = buildQuiz(learned, [...pool, ...kanjiFill], mulberry32(seed), "read", curated);
    return r.ok ? r.questions : [];
  };
  const clozeQs = (curated?: Record<string, string[] | null> | null) =>
    Array.from({ length: 40 }, (_, s) => build(s, curated)).flat().filter((q) => q.type === "vocab-cloze");

  it("có bộ: lựa chọn đúng là từ đích + 3 từ soạn sẵn, kể cả khác dạng đuôi hoặc ngoài pool", () => {
    const qs = clozeQs({ [target.id]: ["とても", "ゆっくり", "あまり"] });
    expect(qs.length).toBeGreaterThan(0);
    for (const q of qs) {
      expect([...q.options].sort()).toEqual(["あまり", "とても", "ゆっくり", "高い"].sort());
      expect(q.options[q.correctIndex]).toBe("高い");
    }
  });

  it("không có bộ cho thẻ này (hoặc null/undefined): chọn ngẫu nhiên như cũ", () => {
    const base = clozeQs();
    expect(clozeQs(null)).toEqual(base);
    expect(clozeQs({ "vocab:999": ["a", "b", "c"] })).toEqual(base);
  });

  it("bộ hỏng (thiếu từ, trùng đáp án, trùng nhau, nằm trong câu) thì bỏ qua và chọn ngẫu nhiên", () => {
    const base = clozeQs();
    for (const bad of [["安い", "古い"], ["高い", "安い", "古い"], ["安い", "安い", "古い"], ["本", "安い", "古い"], ["", "安い", "古い"]]) {
      expect(clozeQs({ [target.id]: bad })).toEqual(base);
    }
  });

  it("thẻ bị bỏ (null): không bao giờ ra câu điền từ, bài vẫn đủ câu từ dạng khác", () => {
    expect(clozeQs().length).toBeGreaterThan(0);
    expect(clozeQs({ [target.id]: null })).toEqual([]);
    for (let seed = 0; seed < 40; seed++) {
      const r = build(seed, { [target.id]: null });
      expect(r).toHaveLength(10);
      expect(r.some((q) => q.type === "vocab-cloze" && q.cardId === target.id)).toBe(false);
    }
  });

  it("vị trí đáp án vẫn xáo theo rng", () => {
    const idx = new Set(clozeQs({ [target.id]: ["とても", "ゆっくり", "あまり"] }).map((q) => q.correctIndex));
    expect(idx.size).toBeGreaterThan(1);
  });
});
