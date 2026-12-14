import { describe, expect, it } from "vitest";
import type { CardKind, SessionCard } from "@/lib/domain/queue";
import { START_SAMPLE_MAX, summarizeStart } from "./start-summary";

function card(kind: CardKind, id: string, isNew: boolean, over: Record<string, unknown> = {}): SessionCard {
  const details =
    kind === "kana"
      ? { script: "hira", kana: id, romaji: "a", grp: "basic" }
      : kind === "kanji"
        ? { kanji: id, han_viet_main: "NHẬT", meaning_vi: "ngày" }
        : kind === "grammar"
          ? { title: id, pattern: "N1 は N2", meaning_vi: "A là B" }
          : { word: id, reading: "がっこう", meaning_vi: "trường" };
  return {
    card: { id: `${kind}:${id}`, kind, level: "N5" },
    details: { ...details, ...over },
    state: isNew ? null : ({ reps: 1 } as SessionCard["state"]),
    isNew,
  } as SessionCard;
}

describe("summarizeStart", () => {
  it("phiên rỗng: mọi số bằng 0, không mẫu", () => {
    expect(summarizeStart([])).toEqual({ total: 0, due: 0, fresh: 0, kinds: [], samples: [], minutes: 0 });
  });

  it("đếm đến hạn, mới và theo loại; loại sắp theo kana, kanji, vocab, grammar", () => {
    const s = summarizeStart([
      card("vocab", "学校", false),
      card("grammar", "～と思います", false),
      card("vocab", "先生", true),
      card("kanji", "日", true),
      card("kana", "あ", true),
    ]);
    expect(s.total).toBe(5);
    expect(s.due).toBe(2);
    expect(s.fresh).toBe(3);
    expect(s.kinds).toEqual([
      { kind: "kana", count: 1 },
      { kind: "kanji", count: 1 },
      { kind: "vocab", count: 2 },
      { kind: "grammar", count: 1 },
    ]);
  });

  it("mẫu: vài thẻ đầu theo thứ tự phiên, chỉ mặt trước, bỏ chữ trùng", () => {
    const cards = [
      card("kanji", "日", false),
      card("vocab", "学校", false),
      card("vocab", "学校", false),
      card("grammar", "～と思います", true),
      card("vocab", "先生", true),
      card("vocab", "本", true),
    ];
    const s = summarizeStart(cards);
    expect(s.samples.map((x) => x.text)).toEqual(["日", "学校", "～と思います", "先生"]);
    expect(s.samples).toHaveLength(START_SAMPLE_MAX);
    const dump = JSON.stringify(s.samples);
    expect(dump).not.toContain("NHẬT");
    expect(dump).not.toContain("trường");
    expect(dump).not.toContain("がっこう");
  });

  it("thẻ thiếu dữ liệu không thành mẫu", () => {
    const s = summarizeStart([{ ...card("vocab", "x", false), details: null } as SessionCard, card("kana", "あ", false)]);
    expect(s.samples.map((x) => x.text)).toEqual(["あ"]);
  });

  it("ước tính theo 20 giây mỗi thẻ, làm tròn lên", () => {
    const many = Array.from({ length: 10 }, (_, i) => card("vocab", `w${i}`, false));
    expect(summarizeStart(many).minutes).toBe(4); // 200s
    expect(summarizeStart(many.slice(0, 1)).minutes).toBe(1);
  });
});

describe("summarizeStart: ước tính phút theo trung vị", () => {
  const cards = Array.from({ length: 30 }, (_, i) => card("vocab", `w${i}`, false));
  it("không có trung vị: mặc định 20 giây/thẻ", () => {
    expect(summarizeStart(cards).minutes).toBe(10);
  });
  it("có trung vị: dùng như trang chính (kẹp 10-60 giây)", () => {
    expect(summarizeStart(cards, 12).minutes).toBe(6);
    expect(summarizeStart(cards, 2).minutes).toBe(5);
    expect(summarizeStart(cards, 500).minutes).toBe(30);
  });
});
