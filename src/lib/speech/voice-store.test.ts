import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetVoiceStoreForTest, voiceStore, VOICE_WAIT_MS } from "./voice-store";

import { resetVoicePrefMemoryForTest, writeVoiceRef } from "./preference";

type V = { name: string; lang: string; voiceURI: string };
const JA: V = { name: "Kyoko", lang: "ja-JP", voiceURI: "kyoko" };
const JA2: V = { name: "Otoya", lang: "ja-JP", voiceURI: "otoya" };

let voices: V[];
let listeners: Map<string, Set<() => void>>;

function installSynth() {
  listeners = new Map();
  vi.stubGlobal("SpeechSynthesisUtterance", class {});
  const wl = new Map<string, Set<() => void>>();
  vi.stubGlobal("window", {
    addEventListener: (type: string, cb: () => void) => {
      if (!wl.has(type)) wl.set(type, new Set());
      wl.get(type)!.add(cb);
    },
    removeEventListener: (type: string, cb: () => void) => wl.get(type)?.delete(cb),
    dispatchEvent: (e: Event) => {
      wl.get(e.type)?.forEach((cb) => cb());
      return true;
    },
    speechSynthesis: {
      getVoices: () => voices,
      addEventListener: (type: string, cb: () => void) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(cb);
      },
      removeEventListener: (type: string, cb: () => void) => listeners.get(type)?.delete(cb),
    },
  });
}
const fire = () => listeners.get("voiceschanged")?.forEach((cb) => cb());

beforeEach(() => {
  vi.useFakeTimers();
  voices = [];
  resetVoiceStoreForTest();
  resetVoicePrefMemoryForTest();
});
afterEach(() => {
  resetVoiceStoreForTest();
  resetVoicePrefMemoryForTest();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("voiceStore", () => {
  it("giọng có ngay: ready", () => {
    voices = [JA];
    installSynth();
    voiceStore.subscribe(() => {});
    expect(voiceStore.getSnapshot().status).toBe("ready");
    expect(voiceStore.getSnapshot().voice).toBe(JA);
  });

  it("giọng đến qua voiceschanged trước 1,5s: ready, báo người đăng ký", () => {
    installSynth();
    const cb = vi.fn();
    voiceStore.subscribe(cb);
    expect(voiceStore.getSnapshot().status).toBe("checking");
    vi.advanceTimersByTime(VOICE_WAIT_MS - 100);
    voices = [JA];
    fire();
    expect(voiceStore.getSnapshot().status).toBe("ready");
    expect(cb).toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(voiceStore.getSnapshot().status).toBe("ready");
  });

  it("hết 1,5s thành no-voice, voiceschanged sau đó nâng lên ready", () => {
    voices = [{ name: "English", lang: "en-US", voiceURI: "en" }];
    installSynth();
    voiceStore.subscribe(() => {});
    vi.advanceTimersByTime(VOICE_WAIT_MS - 1);
    expect(voiceStore.getSnapshot().status).toBe("checking");
    vi.advanceTimersByTime(1);
    expect(voiceStore.getSnapshot().status).toBe("no-voice");
    voices = [JA];
    fire();
    expect(voiceStore.getSnapshot()).toEqual({ status: "ready", voice: JA, voices: [JA] });
  });

  it("liệt kê mọi giọng ja và dùng giọng đã lưu; đổi giọng thì báo người đăng ký", () => {
    voices = [JA, { name: "English", lang: "en-US", voiceURI: "en" }, JA2];
    installSynth();
    writeVoiceRef({ voiceURI: "otoya", name: "Otoya" });
    const cb = vi.fn();
    voiceStore.subscribe(cb);
    const snap = voiceStore.getSnapshot();
    expect(snap.voice).toBe(JA2);
    expect(snap.voices).toEqual([JA, JA2]);
    writeVoiceRef({ voiceURI: "kyoko", name: "Kyoko" });
    expect(voiceStore.getSnapshot().voice).toBe(JA);
    expect(cb).toHaveBeenCalled();
  });

  it("giọng đã lưu không còn trên máy: quay về giọng tự chọn, không lỗi", () => {
    voices = [JA];
    installSynth();
    writeVoiceRef({ voiceURI: "da-go", name: "Da go" });
    voiceStore.subscribe(() => {});
    expect(voiceStore.getSnapshot()).toMatchObject({ status: "ready", voice: JA });
  });

  it("không có speechSynthesis: unsupported", () => {
    vi.stubGlobal("window", {});
    voiceStore.subscribe(() => {});
    expect(voiceStore.getSnapshot().status).toBe("unsupported");
  });
});
