import { describe, expect, it } from "vitest";
import { assignSpeakerVoices, japaneseVoices, needsNetwork, resolveVoice, type VoiceWithUri } from "./voice-select";

const v = (voiceURI: string, lang = "ja-JP", localService = true, def = false): VoiceWithUri => ({ voiceURI, name: `N-${voiceURI}`, lang, localService, default: def });
const A = v("a");
const B = v("b");
const C = v("c");
const EN = v("en", "en-US");

describe("resolveVoice", () => {
  it("dùng giọng đã lưu theo voiceURI, rồi theo tên", () => {
    expect(resolveVoice([A, B], { voiceURI: "b", name: "" })).toBe(B);
    expect(resolveVoice([A, B], { voiceURI: "zzz", name: "N-b" })).toBe(B);
  });
  it("giọng đã lưu biến mất hoặc không phải ja: quay về giọng tự chọn", () => {
    expect(resolveVoice([A, B], { voiceURI: "gone", name: "gone" })).toBe(A);
    expect(resolveVoice([A, EN], { voiceURI: "en", name: "N-en" })).toBe(A);
    expect(resolveVoice([EN], { voiceURI: "a", name: "a" })).toBeNull();
    expect(resolveVoice([A, B], null)).toBe(A);
  });
  it("lọc giọng ja giữ thứ tự, nhận biết giọng cần mạng", () => {
    expect(japaneseVoices([EN, B, A])).toEqual([B, A]);
    expect(needsNetwork(v("x", "ja-JP", false))).toBe(true);
    expect(needsNetwork(A)).toBe(false);
  });
});

describe("assignSpeakerVoices", () => {
  it("nhân vật đầu dùng giọng đã chọn, nhân vật sau giọng khác theo thứ tự ổn định", () => {
    const m = assignSpeakerVoices(["x", "y", "z"], [C, A, B], B, true);
    expect(m.get("x")).toBe(B);
    expect(m.get("y")).toBe(A); // còn lại xếp theo voiceURI: a, c
    expect(m.get("z")).toBe(C);
    // Thứ tự giọng trên máy đổi thì kết quả không đổi
    const m2 = assignSpeakerVoices(["x", "y", "z"], [A, B, C], B, true);
    expect([...m2.values()]).toEqual([...m.values()]);
  });
  it("nhiều nhân vật hơn giọng thì quay vòng", () => {
    const m = assignSpeakerVoices(["x", "y", "z"], [A, B], A, true);
    expect([m.get("x"), m.get("y"), m.get("z")]).toEqual([A, B, A]);
  });
  it("tắt công tắc hoặc chỉ có 1 giọng ja: mọi nhân vật dùng giọng đã chọn", () => {
    expect(assignSpeakerVoices(["x", "y"], [A, B], A, false).get("y")).toBe(A);
    expect(assignSpeakerVoices(["x", "y"], [A, EN], A, true).get("y")).toBe(A);
  });
  it("không có giọng đã chọn: null", () => {
    expect(assignSpeakerVoices(["x"], [], null, true).get("x")).toBeNull();
  });
});
