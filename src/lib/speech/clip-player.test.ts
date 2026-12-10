import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clipRate, playClip, playClipSequence } from "./clip-player";
import { speak, stopSpeaking } from "./speak";

class FakeUtterance {
  text: string;
  lang = "";
  rate = 1;
  pitch: number | undefined = undefined;
  voice: unknown = null;
  onend?: () => void;
  onerror?: () => void;
  constructor(text: string) {
    this.text = text;
  }
}

class FakeAudio {
  static all: FakeAudio[] = [];
  static failPlay = false;
  src = "";
  playbackRate = 1;
  defaultPlaybackRate = 1;
  preservesPitch = false;
  preload = "";
  paused = true;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  /** Mọi `src` đã nạp theo thứ tự. */
  loaded: string[] = [];
  constructor() {
    FakeAudio.all.push(this);
  }
  setAttribute() {}
  removeAttribute() {
    this.src = "";
  }
  play() {
    this.loaded.push(this.src);
    this.paused = false;
    return FakeAudio.failPlay ? Promise.reject(new Error("blocked")) : Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
}

let spoken: FakeUtterance[];
const player = () => FakeAudio.all[0];

beforeEach(() => {
  spoken = [];
  FakeAudio.all = [];
  FakeAudio.failPlay = false;
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("window", { speechSynthesis: { speak: (u: FakeUtterance) => spoken.push(u), cancel: () => {} } });
  speak("", null);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("clipRate", () => {
  it("kẹp 0.5 đến 1.5, mặc định 1", () => {
    expect(clipRate(0.75)).toBe(0.75);
    expect(clipRate(0.95)).toBe(0.95);
    expect(clipRate(0.1)).toBe(0.5);
    expect(clipRate(9)).toBe(1.5);
    expect(clipRate(undefined)).toBe(1);
  });
});

describe("playClipSequence", () => {
  const items = [
    { url: "/a/0.mp3", fallback: { text: "あ", rate: 0.75 } },
    { url: "/a/1.mp3", fallback: { text: "い", rate: 0.75 } },
    { url: "/a/2.mp3", fallback: { text: "う", rate: 0.75 } },
  ];

  it("phát lần lượt đúng file, báo onItem theo chỉ số, tốc độ qua playbackRate giữ cao độ, onEnd một lần", () => {
    const seen: number[] = [];
    const onEnd = vi.fn();
    playClipSequence(items, 0.75, { onItem: (i) => seen.push(i), onEnd });
    const a = player();
    expect(a.src).toBe("/a/0.mp3");
    expect(a.playbackRate).toBe(0.75);
    expect(a.defaultPlaybackRate).toBe(0.75);
    expect(a.preservesPitch).toBe(true);
    a.onended?.();
    expect(a.src).toBe("/a/1.mp3");
    a.onended?.();
    expect(a.src).toBe("/a/2.mp3");
    expect(onEnd).not.toHaveBeenCalled();
    a.onended?.();
    expect(a.loaded).toEqual(["/a/0.mp3", "/a/1.mp3", "/a/2.mp3"]);
    expect(seen).toEqual([0, 1, 2]);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(spoken).toHaveLength(0);
  });

  it("tải trước câu kế bằng phần tử thứ hai, không preload cả bài", () => {
    playClipSequence(items, 1);
    const warm = FakeAudio.all[1];
    expect(warm.src).toBe("/a/1.mp3");
    player().onended?.();
    expect(warm.src).toBe("/a/2.mp3");
    expect(FakeAudio.all).toHaveLength(2);
  });

  it("file lỗi: câu đó rơi về giọng máy rồi chuỗi đi tiếp bằng file", () => {
    const onEnd = vi.fn();
    playClipSequence(items, 1, { onEnd });
    player().onerror?.();
    expect(spoken.map((u) => u.text)).toEqual(["あ"]);
    spoken[0].onend?.();
    expect(player().src).toBe("/a/1.mp3");
    player().onended?.();
    player().onended?.();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("play() bị chặn: rơi về giọng máy cho câu đó, không treo", async () => {
    FakeAudio.failPlay = true;
    const onEnd = vi.fn();
    playClipSequence([items[0]], 1, { onEnd });
    await Promise.resolve();
    await Promise.resolve();
    expect(spoken.map((u) => u.text)).toEqual(["あ"]);
    spoken[0].onend?.();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("Dừng: pause, onEnd đúng một lần, không phát tiếp", () => {
    const onEnd = vi.fn();
    playClipSequence(items, 1, { onEnd });
    stopSpeaking();
    expect(player().paused).toBe(true);
    expect(onEnd).toHaveBeenCalledTimes(1);
    player().onended?.();
    expect(player().loaded).toEqual(["/a/0.mp3"]);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("lượt khác thay thế thì chuỗi cũ kết thúc", () => {
    const onEnd = vi.fn();
    playClipSequence(items, 1, { onEnd });
    speak("え", null);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(player().paused).toBe(true);
  });

  it("không có file nào: đi đường giọng máy như cũ", () => {
    playClipSequence([{ fallback: { text: "あ" } }, { url: null, fallback: { text: "い" } }], 1);
    expect(FakeAudio.all).toHaveLength(0);
    expect(spoken[0].text).toBe("あ");
  });

  it("playClip phát một file và báo onEnd", () => {
    const onEnd = vi.fn();
    playClip(items[0], 1, onEnd);
    player().onended?.();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
