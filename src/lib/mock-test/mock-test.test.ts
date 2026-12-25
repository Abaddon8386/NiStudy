import { describe, expect, it } from "vitest";
import type { ReadingPassage } from "@/lib/learning/reading";
import {
  HISTORY_MAX,
  addHistory,
  allQuestions,
  buildMockTest,
  buildMockTestMatching,
  clearProgress,
  formatClock,
  historyKey,
  isExpired,
  loadHistory,
  loadProgress,
  makeOptions,
  progressKey,
  remainingMs,
  saveProgress,
  scoreMockTest,
  shortfalls,
  signatureMatches,
  testSignature,
  withReading,
  MOCK_DURATION_MS,
  MOCK_STORAGE_PREFIX,
  type HistoryEntry,
  type MockSource,
  type StorageLike,
} from "./index";
import { rngFromSeed } from "./rng";

// Từ có kanji: cách đọc khác chữ, vài từ cùng độ dài để thử ưu tiên nhiễu.
const KANJI_WORDS = ["日本", "学生", "先生", "友達", "電話", "会社", "図書館", "天気", "毎日", "今日", "来年", "病院", "駅前", "食堂"];
function vocab(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const word = i < KANJI_WORDS.length ? KANJI_WORDS[i] : `かな${i}`;
    // Từ kana (i >= 14) có câu ví dụ dùng được cho câu ngữ cảnh.
    const example = i >= KANJI_WORDS.length ? `これは ${word} です。` : null;
    return { id: `vocab:${i}`, word, reading: `よみ${i}`.padEnd(3 + (i % 4), "あ"), meaningVi: `nghĩa số ${i}`, example };
  });
}
const exercise = (i: number, extra: Partial<{ choices: string[]; answer: string; prompt_ja: string }> = {}) => ({
  type: "cloze" as const,
  prompt_ja: `わたし＿＿がくせいです${i}。`,
  answer: "は",
  choices: ["は", "が", "を", "に"],
  vi: `Tôi là sinh viên ${i}.`,
  ...extra,
});
const points = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ pointId: `n5-${String(i).padStart(2, "0")}`, title: `Điểm ${i}`, exercises: [exercise(i), exercise(i + 100)] }));

function passage(id: string, kind: "reading" | "listening", nq = 3): ReadingPassage {
  return {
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
    paragraphs: [[{ ja: "私は学生です。", ruby: "私[わたし]は学生[がくせい]です。", vi: "Tôi là sinh viên.", speaker: "a" }]],
    glossary: [],
    questions: Array.from({ length: nq }, (_, q) => ({
      prompt_ja: `しつもん${q}`,
      prompt_ruby: `しつもん${q}`,
      prompt_vi: `Câu ${q}`,
      choices: ["いち", "に", "さん", "よん"],
      choices_vi: ["1", "2", "3", "4"],
      answer: q % 4,
      explain_vi: `Giải thích ${q}`,
    })),
  };
}
function source(over: Partial<MockSource> = {}): MockSource {
  return {
    vocab: vocab(60),
    grammar: points(12),
    readings: ["r1", "r2", "r3"].map((id) => passage(id, "reading")),
    listenings: ["l1", "l2", "l3"].map((id) => passage(id, "listening")),
    ...over,
  };
}

describe("buildMockTest", () => {
  it("đủ nội dung: 12 + 8 + 2 bài đọc + 2 bài nghe, không báo thiếu", () => {
    const t = buildMockTest("N5", "seed-1", source());
    const [vocabS, gram, read, listen] = t.sections;
    expect(vocabS.questions).toHaveLength(12);
    expect(vocabS.questions.filter((q) => q.kind === "vocab-reading")).toHaveLength(4);
    expect(vocabS.questions.filter((q) => q.kind === "vocab-meaning")).toHaveLength(4);
    expect(vocabS.questions.filter((q) => q.kind === "vocab-context")).toHaveLength(4);
    expect(gram.questions).toHaveLength(8);
    expect(read.passages).toHaveLength(2);
    expect(listen.passages).toHaveLength(2);
    expect(read.questions).toHaveLength(6);
    expect(listen.questions).toHaveLength(6);
    expect(shortfalls(t)).toEqual([]);
  });

  it("không trùng câu và không trùng từ giữa hai dạng câu từ vựng", () => {
    for (const seed of ["a", "b", "c", "d", "e"]) {
      const t = buildMockTest("N5", seed, source());
      const qs = allQuestions(t);
      expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
      const vq = t.sections[0].questions;
      const words = vq.map((q) => (q.kind === "vocab-context" ? q.fill!.word : q.stem));
      expect(new Set(words).size).toBe(words.length);
      const points = t.sections[1].questions.map((q) => q.id.split(":")[1]);
      expect(new Set(points).size).toBe(points.length);
    }
  });

  it("đáp án đúng có trong lựa chọn đúng một lần, chỉ số đúng sau khi trộn, lựa chọn không trùng nhau", () => {
    for (const seed of ["s1", "s2", "s3", "s4", "s5", "s6"]) {
      const t = buildMockTest("N5", seed, source());
      for (const q of allQuestions(t)) {
        const keys = q.options.map((o) => o.normalize("NFC").toLowerCase());
        expect(new Set(keys).size).toBe(q.options.length);
        expect(q.correct).toBeGreaterThanOrEqual(0);
        expect(q.correct).toBeLessThan(q.options.length);
        expect(q.options.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("câu cách đọc: đáp án là reading của từ, nhiễu là reading của từ khác; câu nghĩa: đáp án là meaning_vi", () => {
    const src = source();
    const t = buildMockTest("N5", "x", src);
    for (const q of t.sections[0].questions) {
      if (q.kind === "vocab-context") continue;
      const v = src.vocab.find((x) => x.word === q.stem)!;
      if (q.kind === "vocab-reading") {
        expect(q.options[q.correct]).toBe(v.reading.normalize("NFC"));
        expect(q.options).toHaveLength(4);
        expect(src.vocab.some((x) => x.word === v.word && /[一-鿿]/.test(x.word))).toBe(true);
        for (const o of q.options) expect(src.vocab.map((x) => x.reading)).toContain(o);
      } else {
        expect(q.options[q.correct]).toBe(v.meaningVi);
        expect(q.stemNote).toBe(v.reading);
      }
    }
  });

  it("câu ngữ cảnh: có chỗ trống, đáp án là từ đích, nhiễu là chữ từ khác, không có bản dịch, không lộ từ trong câu", () => {
    const src = source();
    for (const seed of ["c1", "c2", "c3", "c4"]) {
      const t = buildMockTest("N5", seed, src);
      const cq = t.sections[0].questions.filter((q) => q.kind === "vocab-context");
      expect(cq).toHaveLength(4);
      for (const q of cq) {
        expect(q.stem).toContain("＿＿");
        expect(q.translation).toBeNull();
        expect(q.optionsLang).toBe("ja");
        expect(q.options).toHaveLength(4);
        expect(q.options[q.correct]).toBe(q.fill!.word);
        expect(src.vocab.some((v) => v.word === q.fill!.word)).toBe(true);
        for (const o of q.options) {
          expect(src.vocab.some((v) => v.word === o)).toBe(true);
          if (o !== q.fill!.word) expect(q.stem.replace(/\[.*?\]/g, "")).not.toContain(o);
        }
      }
    }
  });

  it("thiếu câu ngữ cảnh: bù bằng câu nghĩa/cách đọc, vẫn đủ 12 câu", () => {
    const src = source({ vocab: vocab(60).map((v, i) => ({ ...v, example: i === 20 ? v.example : null })) });
    const t = buildMockTest("N5", "bu", src);
    const vq = t.sections[0].questions;
    expect(vq).toHaveLength(12);
    expect(vq.filter((q) => q.kind === "vocab-context").length).toBeLessThanOrEqual(1);
    expect(vq.filter((q) => q.kind === "vocab-reading")).toHaveLength(4);
    expect(shortfalls(t).some((x) => x.id === "vocab")).toBe(false);
    const none = buildMockTest("N5", "bu", source({ vocab: vocab(60).map((v) => ({ ...v, example: null })) }));
    expect(none.sections[0].questions).toHaveLength(12);
    expect(none.sections[0].questions.some((q) => q.kind === "vocab-context")).toBe(false);
  });

  it("đề cũ (chữ ký thiếu hoặc lệch) không khớp và không gây lỗi", () => {
    const t = buildMockTest("N5", "old", source());
    expect(signatureMatches(undefined, t)).toBe(false);
    expect(signatureMatches("deadbeef", t)).toBe(false);
    expect(signatureMatches(testSignature(t), t)).toBe(true);
  });

  it("cùng seed cho cùng đề, khác seed thường khác đề", () => {
    const a = buildMockTest("N5", "same", source());
    const b = buildMockTest("N5", "same", source());
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    // Thứ tự đầu vào khác nhau vẫn ra cùng đề.
    const src = source();
    const flipped = { ...src, vocab: src.vocab.slice().reverse(), grammar: src.grammar.slice().reverse() };
    expect(JSON.stringify(buildMockTest("N5", "same", flipped))).toBe(JSON.stringify(a));
    const ids = (s: string) => allQuestions(buildMockTest("N5", s, source())).map((q) => q.id).join();
    expect(new Set(["a", "b", "c", "d"].map(ids)).size).toBeGreaterThan(1);
  });

  it("đáp án đúng không luôn ở cùng một vị trí", () => {
    const pos = new Set<number>();
    for (const seed of ["1", "2", "3", "4", "5", "6", "7", "8"]) {
      for (const q of allQuestions(buildMockTest("N5", seed, source()))) pos.add(q.correct);
    }
    expect(pos.size).toBeGreaterThan(1);
  });

  it("thiếu nội dung: giảm số câu, báo thiếu, không lỗi", () => {
    const t = buildMockTest("N4", "short", {
      vocab: vocab(3),
      grammar: points(2),
      readings: [passage("r1", "reading")],
      listenings: [],
    });
    expect(t.level).toBe("N4");
    expect(t.sections[0].questions.length).toBeLessThan(12);
    expect(t.sections[1].questions).toHaveLength(2);
    expect(t.sections[2].passages).toHaveLength(1);
    expect(t.sections[3].passages).toHaveLength(0);
    const s = shortfalls(t);
    expect(s.map((x) => x.id)).toEqual(["vocab", "grammar", "reading", "listening"]);
    expect(s.find((x) => x.id === "listening")).toMatchObject({ target: 2, actual: 0, unit: "bài" });
  });

  it("nguồn rỗng không lỗi", () => {
    const t = buildMockTest("N5", "empty", { vocab: [], grammar: [], readings: [], listenings: [] });
    expect(allQuestions(t)).toEqual([]);
    expect(scoreMockTest(t, {}).weakest).toBeNull();
    expect(scoreMockTest(t, {}).pct).toBe(0);
  });

  it("bỏ dữ liệu hỏng: đáp án ngoài khoảng, bài tập không có chỗ trống, thiếu nhiễu", () => {
    const bad = passage("bad", "reading", 2);
    bad.questions[0].answer = 9;
    const t = buildMockTest("N5", "bad", {
      vocab: [
        { id: "v1", word: "日本", reading: "にほん", meaningVi: "Nhật" },
        { id: "v2", word: "学生", reading: "がくせい", meaningVi: "sinh viên" },
      ],
      grammar: [
        { pointId: "g1", title: "g1", exercises: [exercise(1, { prompt_ja: "ここにはない" })] },
        { pointId: "g2", title: "g2", exercises: [exercise(2, { choices: ["は"] })] },
      ],
      readings: [bad],
      listenings: [],
    });
    expect(t.sections[0].questions).toEqual([]); // chỉ 2 từ: không đủ 3 nhiễu
    expect(t.sections[1].questions).toEqual([]);
    expect(t.sections[2].questions).toHaveLength(1);
  });

  it("chuẩn hóa NFC: nhiễu trùng đáp án đúng sau NFC bị loại", () => {
    const nfd = "が".normalize("NFD");
    expect(nfd).not.toBe("が");
    const o = makeOptions("が", [nfd, "は", "を", "に", "で"], rngFromSeed("n"))!;
    expect(o.options).toHaveLength(4);
    expect(o.options.filter((x) => x === "が")).toHaveLength(1);
    expect(o.options.every((x) => x === x.normalize("NFC"))).toBe(true);
    expect(o.options[o.correct]).toBe("が");
    // Vietnamese: dấu tổ hợp.
    const vi = makeOptions("Việt".normalize("NFD"), ["Việt", "Nhật", "Hàn", "Trung"], rngFromSeed("v"))!;
    expect(vi.options.filter((x) => x === "Việt")).toHaveLength(1);
  });

  it("makeOptions: thiếu nhiễu thì null; đáp án đúng luôn đúng một lần", () => {
    expect(makeOptions("a", ["b", "c"], rngFromSeed("1"))).toBeNull();
    expect(makeOptions("a", ["a", "A", "b"], rngFromSeed("1"), 2)!.options).toHaveLength(2);
    expect(makeOptions("", ["b"], rngFromSeed("1"), 2)).toBeNull();
  });

  it("ngữ pháp: nhiều hơn 4 lựa chọn thì còn 4 và vẫn có đáp án đúng", () => {
    const t = buildMockTest("N5", "g", {
      vocab: [],
      grammar: [{ pointId: "g1", title: "g1", exercises: [exercise(1, { choices: ["は", "が", "を", "に", "で", "へ"] })] }],
      readings: [],
      listenings: [],
    });
    const q = t.sections[1].questions[0];
    expect(q.options).toHaveLength(4);
    expect(q.options[q.correct]).toBe("は");
  });
});

describe("scoreMockTest", () => {
  const t = buildMockTest("N5", "score", source());
  const qs = allQuestions(t);
  const right = Object.fromEntries(qs.map((q) => [q.id, q.correct]));

  it("đúng hết: 100% và không có phần yếu", () => {
    const s = scoreMockTest(t, right);
    expect(s.correct).toBe(qs.length);
    expect(s.pct).toBe(100);
    expect(s.weakest).toBeNull();
    expect(s.sections.every((x) => x.pct === 100)).toBe(true);
  });

  it("để trống là sai, báo số câu đã làm, phần yếu là phần % thấp nhất", () => {
    const answers = { ...right };
    // Bỏ trống cả phần ngữ pháp, sai một câu từ vựng.
    for (const q of t.sections[1].questions) delete answers[q.id];
    const v0 = t.sections[0].questions[0];
    answers[v0.id] = (v0.correct + 1) % v0.options.length;
    const s = scoreMockTest(t, answers);
    const byId = Object.fromEntries(s.sections.map((x) => [x.id, x]));
    expect(byId.vocab.correct).toBe(11);
    expect(byId.grammar).toMatchObject({ correct: 0, total: 8, answered: 0, pct: 0 });
    expect(s.weakest).toBe("grammar");
    expect(s.correct).toBe(qs.length - 8 - 1);
    expect(s.answered).toBe(qs.length - 8);
    expect(s.outcomes[v0.id]).toBe("wrong");
    expect(s.outcomes[t.sections[1].questions[0].id]).toBe("blank");
  });

  it("đáp án không hợp lệ (ngoài khoảng, không nguyên) tính là chưa làm", () => {
    const q = qs[0];
    const s = scoreMockTest(t, { [q.id]: 99, [qs[1].id]: -1, [qs[2].id]: 0.5 });
    expect(s.answered).toBe(0);
    expect(s.correct).toBe(0);
  });

  it("hòa thì chọn phần đứng trước", () => {
    const s = scoreMockTest(t, {});
    expect(s.weakest).toBe("vocab");
  });
});

describe("thời gian", () => {
  it("còn lại, hết giờ, định dạng", () => {
    expect(remainingMs(1000, 1000)).toBe(MOCK_DURATION_MS);
    expect(remainingMs(1000, 1000 + 60_000)).toBe(MOCK_DURATION_MS - 60_000);
    expect(isExpired(1000, 1000 + MOCK_DURATION_MS - 1)).toBe(false);
    expect(isExpired(1000, 1000 + MOCK_DURATION_MS)).toBe(true);
    expect(remainingMs(0, 10 * MOCK_DURATION_MS)).toBe(0);
    expect(formatClock(MOCK_DURATION_MS)).toBe("40:00");
    expect(formatClock(59_001)).toBe("01:00");
    expect(formatClock(0)).toBe("00:00");
    expect(formatClock(-5)).toBe("00:00");
  });
});

function fakeStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}
const entry = (n: number): HistoryEntry => ({
  level: "N5",
  seed: `s${n}`,
  startedAt: n,
  finishedAt: n + 10,
  answers: { a: 1 },
  plays: {},
  correct: n,
  total: 30,
  timedOut: false,
  sections: [{ id: "vocab", correct: n, total: 12 }],
});

describe("lưu trữ", () => {
  it("khóa gắn userId và có tiền tố chung", () => {
    expect(progressKey("u1").startsWith(MOCK_STORAGE_PREFIX)).toBe(true);
    expect(historyKey("u1")).not.toBe(historyKey("u2"));
    expect(progressKey("u1")).not.toBe(historyKey("u1"));
  });

  it("tiến độ: lưu, đọc, xóa; người dùng khác không thấy", () => {
    const st = fakeStorage();
    const p = { v: 1 as const, level: "N4" as const, seed: "abc", startedAt: 123, answers: { x: 2 }, plays: { l1: 1 }, section: 2 };
    expect(saveProgress(st, "u1", p)).toBe(true);
    expect(loadProgress(st, "u1")).toEqual(p);
    expect(loadProgress(st, "u2")).toBeNull();
    clearProgress(st, "u1");
    expect(loadProgress(st, "u1")).toBeNull();
  });

  it("dữ liệu hỏng hoặc sai dạng thì coi như không có", () => {
    const st = fakeStorage();
    st.setItem(progressKey("u"), "{không phải json");
    expect(loadProgress(st, "u")).toBeNull();
    st.setItem(progressKey("u"), JSON.stringify({ v: 1, level: "N3", seed: "a", startedAt: 1, answers: {}, plays: {}, section: 0 }));
    expect(loadProgress(st, "u")).toBeNull();
    st.setItem(progressKey("u"), JSON.stringify({ v: 1, level: "N5", seed: "a", startedAt: 1, answers: { x: "1" }, plays: {}, section: 0 }));
    expect(loadProgress(st, "u")).toBeNull();
    st.setItem(historyKey("u"), JSON.stringify([{ bad: true }, entry(1)]));
    expect(loadHistory(st, "u")).toHaveLength(1);
    st.setItem(historyKey("u"), "xyz");
    expect(loadHistory(st, "u")).toEqual([]);
  });

  it("lịch sử: mới nhất trước, tối đa 10", () => {
    const st = fakeStorage();
    for (let i = 1; i <= 13; i++) addHistory(st, "u1", entry(i));
    const h = loadHistory(st, "u1");
    expect(h).toHaveLength(HISTORY_MAX);
    expect(h[0].seed).toBe("s13");
    expect(h[9].seed).toBe("s4");
    expect(loadHistory(st, "u2")).toEqual([]);
  });

  it("storage null hoặc ném lỗi không làm hỏng", () => {
    const boom: StorageLike = {
      getItem: () => {
        throw new Error("x");
      },
      setItem: () => {
        throw new Error("x");
      },
      removeItem: () => {
        throw new Error("x");
      },
    };
    for (const st of [null, boom]) {
      expect(loadProgress(st, "u")).toBeNull();
      expect(saveProgress(st, "u", { v: 1, level: "N5", seed: "a", startedAt: 1, answers: {}, plays: {}, section: 0 })).toBe(false);
      expect(() => clearProgress(st, "u")).not.toThrow();
      expect(loadHistory(st, "u")).toEqual([]);
      expect(addHistory(st, "u", entry(1))).toHaveLength(1);
    }
  });
});

describe("chữ ký đề (nội dung đổi)", () => {
  it("cùng nội dung + seed thì cùng chữ ký; chữ ký ổn định", () => {
    const a = buildMockTest("N5", "seed-1", source());
    const b = buildMockTest("N5", "seed-1", source());
    expect(testSignature(a)).toBe(testSignature(b));
    expect(testSignature(a)).toMatch(/^[0-9a-f]{8}$/);
    expect(signatureMatches(testSignature(a), b)).toBe(true);
  });

  it("nội dung đổi (bớt bài, sửa đáp án) thì không khớp", () => {
    const base = buildMockTest("N5", "seed-1", source());
    const sig = testSignature(base);
    const fewer = buildMockTest("N5", "seed-1", source({ readings: ["r1", "r2"].map((id) => passage(id, "reading")) }));
    expect(signatureMatches(sig, fewer)).toBe(false);
    // Sửa nội dung đáp án một bài đọc.
    const edited = source();
    edited.readings[0].questions[0].choices = ["x", "y", "z", "w"];
    expect(signatureMatches(sig, buildMockTest("N5", "seed-1", edited))).toBe(false);
  });

  it("thiếu chữ ký (bản lưu cũ) coi như không khớp", () => {
    expect(signatureMatches(undefined, buildMockTest("N5", "s", source()))).toBe(false);
  });

  it("sig được lưu/đọc cùng tiến độ và lịch sử; bản cũ không có sig vẫn đọc được", () => {
    const st = fakeStorage();
    const p = { v: 1 as const, level: "N5" as const, seed: "a", startedAt: 1, answers: {}, plays: {}, section: 0, sig: "abcd1234" };
    saveProgress(st, "u", p);
    expect(loadProgress(st, "u")?.sig).toBe("abcd1234");
    st.setItem(progressKey("u"), JSON.stringify({ ...p, sig: undefined }));
    expect(loadProgress(st, "u")?.sig).toBeUndefined();
    addHistory(st, "u", { ...entry(1), sig: "ff" });
    addHistory(st, "u", entry(2));
    const h = loadHistory(st, "u");
    expect(h[0].sig).toBeUndefined();
    expect(h[1].sig).toBe("ff");
  });
});

describe("withReading", () => {
  it("bỏ ngoặc khi cách đọc rỗng hoặc trùng chữ", () => {
    expect(withReading("なぜ", "なぜ")).toBe("なぜ");
    expect(withReading("なぜ", "")).toBe("なぜ");
    expect(withReading("なぜ", null)).toBe("なぜ");
    expect(withReading("学校", "がっこう")).toBe("学校 (がっこう)");
  });
});

describe("bộ từ nhiễu soạn sẵn cho câu ngữ cảnh", () => {
  const curated = Object.fromEntries(Array.from({ length: 46 }, (_, k) => [`vocab:${k + 14}`, [`甲${k}`, `乙${k}`, `丙${k}`]]));

  it("thẻ có bộ thì lựa chọn là từ đích + đúng 3 từ đó", () => {
    const t = buildMockTest("N5", "cz1", source({ clozeDistractors: curated }));
    const cq = t.sections[0].questions.filter((q) => q.kind === "vocab-context");
    expect(cq).toHaveLength(4);
    for (const q of cq) {
      const id = q.id.replace("v-c:", "");
      const k = Number(id.replace("vocab:", "")) - 14;
      expect([...q.options].sort()).toEqual([q.fill!.word, `甲${k}`, `乙${k}`, `丙${k}`].sort());
      expect(q.options[q.correct]).toBe(q.fill!.word);
    }
  });

  it("thẻ bị bỏ (null) không làm câu ngữ cảnh; phần vẫn đủ câu", () => {
    const base = buildMockTest("N5", "cz6", source({ clozeDistractors: curated })).sections[0].questions.filter((q) => q.kind === "vocab-context");
    const skipIds = base.map((q) => q.id.replace("v-c:", ""));
    const t = buildMockTest("N5", "cz6", source({ clozeDistractors: { ...curated, ...Object.fromEntries(skipIds.map((id) => [id, null])) } }));
    const cq = t.sections[0].questions.filter((q) => q.kind === "vocab-context");
    expect(cq).toHaveLength(4);
    for (const q of cq) expect(skipIds).not.toContain(q.id.replace("v-c:", ""));
    expect(t.sections[0].questions).toHaveLength(12);
  });

  it("không có bộ thì chọn ngẫu nhiên như cũ (đề giống hệt nguồn không có trường này)", () => {
    const a = buildMockTest("N5", "cz2", source());
    const b = buildMockTest("N5", "cz2", source({ clozeDistractors: {} }));
    const c = buildMockTest("N5", "cz2", source({ clozeDistractors: null }));
    expect(testSignature(b)).toBe(testSignature(a));
    expect(testSignature(c)).toBe(testSignature(a));
  });

  it("buildMockTestMatching: đề đã lưu khi chưa có bộ vẫn khớp khi bộ tải được ở lần mở lại", () => {
    const plain = buildMockTest("N5", "cz3", source());
    const sig = testSignature(plain);
    const m = buildMockTestMatching("N5", "cz3", source({ clozeDistractors: curated }), sig);
    expect(m.matched).toBe(true);
    expect(testSignature(m.test)).toBe(sig);
  });

  it("buildMockTestMatching: đề đã lưu cùng bộ khớp; chữ ký lạ hoặc thiếu thì không khớp", () => {
    const withSet = source({ clozeDistractors: curated });
    const sig = testSignature(buildMockTest("N5", "cz4", withSet));
    expect(buildMockTestMatching("N5", "cz4", withSet, sig).matched).toBe(true);
    expect(buildMockTestMatching("N5", "cz4", withSet, "00000000").matched).toBe(false);
    expect(buildMockTestMatching("N5", "cz4", withSet, undefined).matched).toBe(false);
  });

  it("buildMockTestMatching: lưu cùng bộ nhưng lần mở lại không tải được bộ thì không khớp (đề xin làm lại)", () => {
    const sig = testSignature(buildMockTest("N5", "cz5", source({ clozeDistractors: curated })));
    expect(buildMockTestMatching("N5", "cz5", source({ clozeDistractors: null }), sig).matched).toBe(false);
  });
});
