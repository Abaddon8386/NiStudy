import { describe, expect, it } from "vitest";
import type { QuizCard } from "@/lib/domain/quiz";
import {
  buildMatchBoard,
  buildReflexQuestion,
  createReflexDeck,
  filterCards,
  formatTime,
  initialMatch,
  isBoardDone,
  jpRuby,
  rubyMarkup,
  pickSource,
  tapTile,
  viLabel,
} from "./words";

const rng = (seed = 1) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const vocab = (i: number, level = "N5"): QuizCard => ({
  id: `vocab:${i}`, kind: "vocab", level, text: `語${i}`, reading: `ご${i}`, meaningVi: `nghĩa ${i}`, hanViet: null,
});
const kanji = (i: number): QuizCard => ({
  id: `kanji:${i}`, kind: "kanji", level: "N5", text: `漢${i}`, reading: null, meaningVi: `ý ${i}`, hanViet: `âm${i}`,
});
const many = (n: number, f = vocab) => Array.from({ length: n }, (_, i) => f(i));

describe("nhãn", () => {
  it("từ vựng có kanji + cách đọc → ruby; kana thuần giữ nguyên", () => {
    expect(jpRuby(vocab(1))).toBe("語[ご]1");
    expect(jpRuby({ ...vocab(1), text: "ありがとう", reading: "ありがとう" })).toBe("ありがとう");
    expect(jpRuby(kanji(1))).toBe("漢1");
  });
  it("kanji: ÂM HÁN VIỆT · nghĩa", () => {
    expect(viLabel(kanji(1))).toBe("ÂM1 · ý 1");
    expect(viLabel({ ...kanji(1), meaningVi: null })).toBe("ÂM1");
  });
});

describe("rubyMarkup: okurigana nằm ngoài ngoặc", () => {
  it.each([
    ["上げる", "あげる", "上[あ]げる"],
    ["新しい", "あたらしい", "新[あたら]しい"],
    ["頭", "あたま", "頭[あたま]"],
    ["食べ物", "たべもの", "食[た]べ物[もの]"],
    ["お茶", "おちゃ", "お茶[ちゃ]"],
    ["ありがとう", "ありがとう", "ありがとう"],
    ["熱い", "あつい", "熱[あつ]い"],
    ["遊ぶ", "あそぶ", "遊[あそ]ぶ"],
  ])("%s / %s", (t, r, out) => expect(rubyMarkup(t, r)).toBe(out));
  it("không khớp được thì chỉ hiện chữ, không lộ ngoặc", () => {
    expect(rubyMarkup("上げる", "のぼる")).toBe("上げる");
    expect(rubyMarkup("頭", "")).toBe("頭");
  });
});

describe("filterCards / pickSource", () => {
  it("lọc cấp, loại, thiếu dữ liệu và trùng nghĩa", () => {
    const cards = [vocab(1), vocab(2, "N4"), kanji(1), { ...vocab(3), meaningVi: null }, { ...vocab(4), meaningVi: "Nghĩa 1" }];
    expect(filterCards(cards, "N5", "vocab").map((c) => c.id)).toEqual(["vocab:1"]);
  });
  it("dùng thẻ đã học khi đủ", () => {
    const pool = many(10);
    const s = pickSource({ learned: pool.slice(0, 6), pool }, "N5", "vocab", 6)!;
    expect(s.fallback).toBe(false);
    expect(s.cards).toHaveLength(6);
    expect(s.pool).toHaveLength(10);
  });
  it("chưa học đủ thì dùng giáo trình và báo fallback; thiếu cả hai thì null", () => {
    const pool = many(10);
    expect(pickSource({ learned: pool.slice(0, 3), pool }, "N5", "vocab", 6)).toMatchObject({ fallback: true });
    expect(pickSource({ learned: [], pool: many(3) }, "N5", "vocab", 6)).toBeNull();
    expect(pickSource({ learned: [], pool }, "N4", "vocab", 6)).toBeNull();
  });
});

describe("ghép thẻ", () => {
  it("lưới 12 ô, mỗi thẻ một ô Nhật và một ô Việt, ngẫu nhiên theo seed", () => {
    const a = buildMatchBoard(many(10), rng(3));
    const b = buildMatchBoard(many(10), rng(3));
    expect(a).toHaveLength(12);
    expect(a).toEqual(b);
    expect(new Set(a.map((t) => t.key)).size).toBe(12);
    for (const id of new Set(a.map((t) => t.pairId))) expect(a.filter((t) => t.pairId === id).map((t) => t.side).sort()).toEqual(["jp", "vi"]);
    expect(buildMatchBoard(many(10), rng(4))).not.toEqual(a);
  });
  it("thiếu thẻ thì ném lỗi", () => {
    expect(() => buildMatchBoard(many(5), rng())).toThrow();
  });
  it("chọn → ghép đúng → ô mờ; sai thì bỏ chọn và tính lỗi; cùng phía đổi ô; ô đã ghép bị bỏ qua", () => {
    const board = buildMatchBoard(many(6), rng());
    const [t0] = board;
    const mate = board.find((t) => t.pairId === t0.pairId && t.side !== t0.side)!;
    const other = board.find((t) => t.pairId !== t0.pairId && t.side !== t0.side)!;
    const same = board.find((t) => t.pairId !== t0.pairId && t.side === t0.side)!;

    let r = tapTile(board, initialMatch(), t0.key);
    expect(r.outcome).toBe("picked");
    expect(tapTile(board, r.state, t0.key).outcome).toBe("unpicked");
    expect(tapTile(board, r.state, same.key)).toMatchObject({ outcome: "picked", state: { picked: same.key, mistakes: 0 } });

    const bad = tapTile(board, r.state, other.key);
    expect(bad.outcome).toBe("mismatch");
    expect(bad.state).toMatchObject({ picked: null, mistakes: 1 });
    expect(bad.state.matched.size).toBe(0);

    r = tapTile(board, tapTile(board, bad.state, t0.key).state, mate.key);
    expect(r.outcome).toBe("match");
    expect(r.state.matched.has(t0.pairId)).toBe(true);
    expect(tapTile(board, r.state, t0.key).outcome).toBe("ignored");
  });
  it("ghép hết 6 cặp thì xong", () => {
    const board = buildMatchBoard(many(6), rng(9));
    let s = initialMatch();
    for (const id of new Set(board.map((t) => t.pairId))) {
      for (const t of board.filter((x) => x.pairId === id)) s = tapTile(board, s, t.key).state;
    }
    expect(s.mistakes).toBe(0);
    expect(isBoardDone(board, s)).toBe(true);
  });
});

describe("phản xạ", () => {
  it("4 đáp án khác nhau, đúng một đáp án trùng nghĩa của thẻ", () => {
    const pool = many(10);
    const q = buildReflexQuestion(pool[0], pool, rng(5))!;
    expect(q.options).toHaveLength(4);
    expect(new Set(q.options).size).toBe(4);
    expect(q.options[q.correctIndex]).toBe("nghĩa 0");
    expect(q.prompt).toBe("語[ご]0");
  });
  it("nhiễu cùng loại: kanji chỉ lẫn kanji", () => {
    const pool = [...many(6, kanji)];
    const q = buildReflexQuestion(pool[0], pool, rng())!;
    expect(q.options.every((o) => o.includes("·"))).toBe(true);
  });
  it("không đủ nhiễu thì null", () => {
    expect(buildReflexQuestion(vocab(0), many(3), rng())).toBeNull();
  });
  it("bộ sinh không lặp thẻ liền nhau và chạy quá một vòng", () => {
    const pool = many(5);
    const next = createReflexDeck({ cards: pool, pool }, rng(2));
    let last = "";
    for (let i = 0; i < 20; i++) {
      const q = next();
      expect(q.cardId).not.toBe(last);
      last = q.cardId;
    }
  });
});

describe("formatTime", () => {
  it("giây một số lẻ; trên một phút dạng m:ss.s", () => {
    expect(formatTime(12_340)).toBe("12.3s");
    expect(formatTime(75_000)).toBe("1:15.0");
  });
});

describe("pickSource với onlyIds (một bài)", () => {
  const pool = many(20);
  const ids = new Set(pool.slice(5, 12).map((c) => c.id)); // 7 thẻ
  it("chỉ chơi thẻ của bài, đáp án nhiễu lấy từ cả cấp", () => {
    const s = pickSource({ learned: [], pool }, "N5", "vocab", 6, ids)!;
    expect(s.cards.map((c) => c.id).sort()).toEqual([...ids].sort());
    expect(s.pool).toHaveLength(20);
    expect(s.fallback).toBe(false);
  });
  it("bài không đủ thẻ cho trò thì null (không rơi về cả cấp)", () => {
    expect(pickSource({ learned: pool, pool }, "N5", "vocab", 8, ids)).toBeNull();
    expect(pickSource({ learned: [], pool }, "N5", "kanji", 1, ids)).toBeNull();
  });
});

