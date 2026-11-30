import { describe, expect, it } from "vitest";
import { buildSequence, flattenSentences, pitchFor, speakerIndex } from "./listening";

const speakers = [{ id: "a" }, { id: "b" }, { id: "c" }];
const s = (speaker: string, ruby: string) => ({ speaker, ja: ruby, ruby, vi: "" });

describe("listening", () => {
  it("pitch theo thứ tự người nói; id lạ dùng người đầu", () => {
    expect([pitchFor(speakers, "a"), pitchFor(speakers, "b"), pitchFor(speakers, "c")]).toEqual([1.0, 1.3, 0.8]);
    expect(speakerIndex(speakers, "z")).toBe(0);
    expect(speakerIndex(speakers, undefined)).toBe(0);
  });

  it("gộp đoạn và dựng dãy phát: đọc kana, pitch/rate theo người nói và tốc độ", () => {
    const flat = flattenSentences([[s("a", "私[わたし]です。")], [s("b", "はい。"), s("a", "どうぞ。")]]);
    expect(flat).toHaveLength(3);
    expect(buildSequence(flat, speakers, "slow")).toEqual([
      { text: "わたしです。", pitch: 1.0, rate: 0.75 },
      { text: "はい。", pitch: 1.3, rate: 0.75 },
      { text: "どうぞ。", pitch: 1.0, rate: 0.75 },
    ]);
    expect(buildSequence(flat, speakers, "normal")[1].rate).toBe(0.95);
  });
});
