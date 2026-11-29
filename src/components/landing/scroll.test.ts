import { describe, expect, it } from "vitest";
import { clamp01, heroFrame, mixHex, passProgress, pinnedProgress, toneAt } from "./scroll";

describe("tiến độ cuộn của cảnh", () => {
  it("clamp01 giữ trong [0, 1]", () => {
    expect([clamp01(-1), clamp01(0.4), clamp01(2)]).toEqual([0, 0.4, 1]);
  });

  it("pinnedProgress: 0 khi đỉnh chạm đỉnh màn, 1 khi đáy chạm đáy màn", () => {
    // Khối cao 3000, màn 1000: chạy được 2000px.
    expect(pinnedProgress(200, 3000, 1000)).toBe(0); // chưa tới
    expect(pinnedProgress(0, 3000, 1000)).toBe(0);
    expect(pinnedProgress(-1000, 3000, 1000)).toBe(0.5);
    expect(pinnedProgress(-2000, 3000, 1000)).toBe(1);
    expect(pinnedProgress(-5000, 3000, 1000)).toBe(1);
  });

  it("pinnedProgress: khối không cao hơn màn thì luôn 0 (không chia cho 0)", () => {
    expect(pinnedProgress(-100, 800, 1000)).toBe(0);
  });

  it("passProgress: 0 khi đỉnh ở 85% màn, 1 khi lên tới 25%", () => {
    expect(passProgress(850, 1000)).toBe(0);
    expect(passProgress(550, 1000)).toBeCloseTo(0.5);
    expect(passProgress(250, 1000)).toBe(1);
    expect(passProgress(-400, 1000)).toBe(1);
  });

  it("heroFrame: dừng ở từng khung rồi mới trượt sang khung kế", () => {
    expect(heroFrame(0, 5)).toBe(0);
    expect(heroFrame(1, 5)).toBe(4);
    expect(heroFrame(0.25, 5)).toBe(1); // đúng giữa chặng: khung 1 đứng yên
    expect(heroFrame(0.2, 5)).toBe(1); // vừa trượt xong thì đứng yên
    expect(heroFrame(0.15, 5)).toBeCloseTo(0.9375, 4); // đang trượt, easing
    expect(heroFrame(0.125, 5)).toBeCloseTo(0.5, 5); // nửa đường
    expect(heroFrame(0.3, 1)).toBe(0);
  });

  it("mixHex và toneAt pha màu theo vị trí khung", () => {
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mixHex("#102030", "#102030", 0.7)).toBe("#102030");
    expect(mixHex("#fff", "#000", 0.5)).toBe("#808080"); // dạng viết gọn do CSS nén
    const tones = ["#000000", "#ffffff", "#ff0000"];
    expect(toneAt(tones, 0)).toBe("#000000");
    expect(toneAt(tones, 1)).toBe("#ffffff");
    expect(toneAt(tones, 1.5)).toBe("#ff8080");
    expect(toneAt(tones, 2)).toBe("#ff0000");
  });
});
