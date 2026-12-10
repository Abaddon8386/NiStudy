import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AUTO_SPEAK_KEY,
  PER_SPEAKER_KEY,
  VOICE_KEY,
  VOICE_STYLE_KEY,
  parseVoiceRef,
  readAutoSpeak,
  readPerSpeaker,
  readVoiceRef,
  readVoiceStyleId,
  resetVoicePrefMemoryForTest,
  writeAutoSpeak,
  writePerSpeaker,
  writeVoiceRef,
  writeVoiceStyleId,
} from "./preference";

function memory(): Pick<Storage, "getItem" | "setItem"> & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}
const broken = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

describe("tùy chọn tự phát âm", () => {
  it("khóa đúng và mặc định tắt", () => {
    expect(AUTO_SPEAK_KEY).toBe("nihongo:auto-speak");
    expect(readAutoSpeak(memory())).toBe(false);
  });
  it("ghi rồi đọc lại", () => {
    const s = memory();
    expect(writeAutoSpeak(true, s)).toBe(true);
    expect(readAutoSpeak(s)).toBe(true);
    writeAutoSpeak(false, s);
    expect(readAutoSpeak(s)).toBe(false);
  });
  it("lỗi hoặc không có storage: không ném, đọc là tắt, ghi trả false", () => {
    expect(readAutoSpeak(broken)).toBe(false);
    expect(writeAutoSpeak(true, broken)).toBe(false);
    expect(readAutoSpeak(null)).toBe(false);
    expect(writeAutoSpeak(true, null)).toBe(false);
  });
});

describe("tùy chọn giọng đọc (V1)", () => {
  afterEach(() => {
    resetVoicePrefMemoryForTest();
    vi.unstubAllGlobals();
  });

  function stubStorage() {
    const data = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) },
    });
    return data;
  }

  it("khóa đúng", () => {
    expect([VOICE_KEY, VOICE_STYLE_KEY, PER_SPEAKER_KEY]).toEqual(["nihongo:voice", "nihongo:voice-style", "nihongo:voice-per-speaker"]);
  });

  it("lưu và đọc lại giọng, kiểu, công tắc; mặc định Tự nhiên và bật", () => {
    const data = stubStorage();
    expect(readVoiceRef()).toBeNull();
    expect(readVoiceStyleId()).toBe("natural");
    expect(readPerSpeaker()).toBe(true);
    writeVoiceRef({ voiceURI: "u1", name: "Kyoko" });
    writeVoiceStyleId("deep");
    writePerSpeaker(false);
    expect(JSON.parse(data.get(VOICE_KEY)!)).toEqual({ voiceURI: "u1", name: "Kyoko" });
    expect(readVoiceRef()).toEqual({ voiceURI: "u1", name: "Kyoko" });
    expect(readVoiceStyleId()).toBe("deep");
    expect(readPerSpeaker()).toBe(false);
    writeVoiceRef(null);
    expect(data.has(VOICE_KEY)).toBe(false);
  });

  it("dữ liệu hỏng hoặc kiểu lạ rơi về mặc định", () => {
    const data = stubStorage();
    data.set(VOICE_KEY, "{không phải json");
    data.set(VOICE_STYLE_KEY, "anime");
    expect(readVoiceRef()).toBeNull();
    expect(readVoiceStyleId()).toBe("natural");
    expect(parseVoiceRef('{"voiceURI":""}')).toBeNull();
    expect(parseVoiceRef('{"voiceURI":"a"}')).toEqual({ voiceURI: "a", name: "" });
  });

  it("localStorage không ghi được: lựa chọn vẫn có tác dụng trong phiên", () => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => {
          throw new Error("blocked");
        },
        setItem: () => {
          throw new Error("blocked");
        },
      },
    });
    writeVoiceStyleId("child");
    writePerSpeaker(false);
    writeVoiceRef({ voiceURI: "x", name: "X" });
    expect(readVoiceStyleId()).toBe("child");
    expect(readPerSpeaker()).toBe(false);
    expect(readVoiceRef()).toEqual({ voiceURI: "x", name: "X" });
  });
});
