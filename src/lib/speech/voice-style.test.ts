import { describe, expect, it } from "vitest";
import { BASE_RATE, PITCH_RANGE, RATE_RANGE, VOICE_STYLES, applyVoiceStyle, getVoiceStyle, isVoiceStyleId } from "./voice-style";

describe("kiểu giọng", () => {
  it("có đúng 5 kiểu, Tự nhiên đứng đầu và không đổi gì", () => {
    expect(VOICE_STYLES.map((s) => s.id)).toEqual(["natural", "child", "cute", "deep", "clear"]);
    expect(applyVoiceStyle("natural", {})).toEqual({ rate: BASE_RATE });
    expect(applyVoiceStyle("natural", { pitch: 1.3, rate: 0.75 })).toEqual({ pitch: 1.3, rate: 0.75 });
  });

  it("nhân với cao độ/tốc độ gốc của câu, không ghi đè", () => {
    // Chậm rõ x0.8 với tốc độ Chậm của trang nghe (0.75)
    expect(applyVoiceStyle("clear", { pitch: 1, rate: 0.75 }).rate).toBeCloseTo(0.6);
    // Trầm x0.7 với người nói thứ ba (0.8)
    expect(applyVoiceStyle("deep", { pitch: 0.8, rate: 0.95 }).pitch).toBeCloseTo(0.56);
    // Câu không nêu cao độ: gốc là 1
    expect(applyVoiceStyle("cute", {}).pitch).toBeCloseTo(1.25);
    expect(applyVoiceStyle("child", {}).rate).toBeCloseTo(BASE_RATE * 1.05);
  });

  it("kẹp trong khoảng hợp lệ", () => {
    for (const s of VOICE_STYLES) {
      for (const pitch of [0, 0.8, 1, 1.3, 2, 5]) {
        for (const rate of [0.1, 0.75, 0.95, 3]) {
          const r = applyVoiceStyle(s.id, { pitch, rate });
          expect(r.pitch ?? 1).toBeGreaterThanOrEqual(PITCH_RANGE.min);
          expect(r.pitch ?? 1).toBeLessThanOrEqual(PITCH_RANGE.max);
          expect(r.rate).toBeGreaterThanOrEqual(RATE_RANGE.min);
          expect(r.rate).toBeLessThanOrEqual(RATE_RANGE.max);
        }
      }
    }
  });

  it("nhận diện id hợp lệ, id lạ rơi về Tự nhiên", () => {
    expect(isVoiceStyleId("deep")).toBe(true);
    expect(isVoiceStyleId("anime")).toBe(false);
    expect(getVoiceStyle("x" as never).id).toBe("natural");
  });
});
