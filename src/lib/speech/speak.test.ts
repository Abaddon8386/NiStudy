import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { speak, speakSequence, stopSpeaking, watchdogMs } from "./speak";
import { resetVoicePrefMemoryForTest, writeVoiceStyleId } from "./preference";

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

let spoken: FakeUtterance[];
let cancels: number;

beforeEach(() => {
  spoken = [];
  cancels = 0;
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  // cancel() thật không bắn sự kiện đồng bộ; sự kiện đến muộn được test mô phỏng bằng tay.
  vi.stubGlobal("window", {
    speechSynthesis: { speak: (u: FakeUtterance) => spoken.push(u), cancel: () => void cancels++ },
  });
  // Mỗi test kết thúc lượt còn treo để module không giữ trạng thái giữa các test.
  speak("", null);
});

afterEach(() => {
  resetVoicePrefMemoryForTest();
  vi.unstubAllGlobals();
});

describe("kiểu giọng áp lên utterance", () => {
  it("Tự nhiên: giữ tốc độ 0.9 và không đặt cao độ", () => {
    speak("あ", null);
    expect(spoken[0].rate).toBe(0.9);
    expect(spoken[0].pitch).toBeUndefined();
  });

  it("speak nhân kiểu vào cao độ và tốc độ", () => {
    writeVoiceStyleId("cute");
    speak("あ", null);
    expect(spoken[0].pitch).toBeCloseTo(1.25);
    expect(spoken[0].rate).toBeCloseTo(0.9 * 0.95);
  });

  it("speakSequence: nhân kiểu với cao độ từng người nói và tốc độ trang nghe; giọng riêng của câu thắng giọng chung", () => {
    writeVoiceStyleId("clear");
    const own = { voiceURI: "own" } as unknown as SpeechSynthesisVoice;
    const shared = { voiceURI: "shared" } as unknown as SpeechSynthesisVoice;
    speakSequence([{ text: "あ", pitch: 1.3, rate: 0.75, voice: own }, { text: "い", pitch: 1.0, rate: 0.75 }], shared);
    expect(spoken[0].voice).toBe(own);
    expect(spoken[0].pitch).toBeCloseTo(1.3);
    expect(spoken[0].rate).toBeCloseTo(0.6);
    spoken[0].onend?.();
    expect(spoken[1].voice).toBe(shared);
  });
});

describe("speak", () => {
  it("phát ja-JP và gọi onEnd đúng một lần khi onend (kể cả onerror đến sau)", () => {
    const onEnd = vi.fn();
    speak("あ", null, { onEnd });
    expect(spoken[0].lang).toBe("ja-JP");
    expect(onEnd).not.toHaveBeenCalled();
    spoken[0].onend?.();
    spoken[0].onerror?.();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("bấm cùng nút hai lần: lượt đầu kết thúc ngay (đồng bộ), lượt hai vẫn đang phát, sự kiện muộn của lượt đầu bị bỏ", () => {
    const first = vi.fn();
    const second = vi.fn();
    speak("あ", null, { onEnd: first });
    speak("あ", null, { onEnd: second });
    expect(first).toHaveBeenCalledTimes(1);
    expect(cancels).toBe(2);
    expect(second).not.toHaveBeenCalled();
    spoken[0].onend?.(); // sự kiện đến muộn sau cancel
    spoken[0].onerror?.();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
    spoken[1].onend?.();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("bấm X rồi Y: X tắt ngay, Y không bị sự kiện của X ghi đè", () => {
    const x = vi.fn();
    const y = vi.fn();
    speak("X", null, { onEnd: x });
    speak("Y", null, { onEnd: y });
    expect(x).toHaveBeenCalledTimes(1);
    expect(y).not.toHaveBeenCalled();
    spoken[0].onerror?.();
    expect(y).not.toHaveBeenCalled();
    spoken[1].onend?.();
    expect(y).toHaveBeenCalledTimes(1);
    expect(x).toHaveBeenCalledTimes(1);
  });

  it("Safari không bắn sự kiện: lượt sau vẫn đóng lượt trước", () => {
    const x = vi.fn();
    speak("X", null, { onEnd: x });
    speak("Y", null);
    expect(x).toHaveBeenCalledTimes(1);
  });

  it("không có speechSynthesis hoặc văn bản rỗng: gọi onEnd ngay", () => {
    const a = vi.fn();
    speak("", null, { onEnd: a });
    expect(a).toHaveBeenCalledTimes(1);
    vi.stubGlobal("window", {});
    const b = vi.fn();
    speak("あ", null, { onEnd: b });
    expect(b).toHaveBeenCalledTimes(1);
  });

  it("speak ném lỗi: onEnd được gọi một lần", () => {
    vi.stubGlobal("window", {
      speechSynthesis: {
        cancel: () => {},
        speak: () => {
          throw new Error("x");
        },
      },
    });
    const onEnd = vi.fn();
    speak("あ", null, { onEnd });
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});

describe("stopSpeaking", () => {
  it("báo kết thúc lượt đang phát một lần, gọi cancel, sự kiện muộn bị bỏ", () => {
    const onEnd = vi.fn();
    speak("あ", null, { onEnd });
    const before = cancels;
    stopSpeaking();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(cancels).toBe(before + 1);
    spoken[0].onend?.();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("không có lượt nào: không lỗi, vẫn gọi cancel; không có speechSynthesis: không làm gì", () => {
    const before = cancels;
    stopSpeaking();
    expect(cancels).toBe(before + 1);
    vi.stubGlobal("window", {});
    expect(() => stopSpeaking()).not.toThrow();
  });

  it("speak sau stop vẫn phát bình thường", () => {
    speak("X", null);
    stopSpeaking();
    const y = vi.fn();
    speak("Y", null, { onEnd: y });
    spoken[1].onend?.();
    expect(y).toHaveBeenCalledTimes(1);
  });
});

describe("speak: pitch và rate", () => {
  it("mặc định rate 0.9 và không đặt pitch; truyền vào thì dùng", () => {
    speak("あ", null);
    expect(spoken[0].rate).toBe(0.9);
    expect(spoken[0].pitch).toBeUndefined();
    speak("い", null, { pitch: 1.3, rate: 0.75 });
    expect(spoken[1].rate).toBe(0.75);
    expect(spoken[1].pitch).toBe(1.3);
  });
});

describe("speakSequence", () => {
  const items = [
    { text: "A", pitch: 1, rate: 0.95 },
    { text: "B", pitch: 1.3, rate: 0.95 },
    { text: "C", pitch: 0.8, rate: 0.95 },
  ];

  it("phát lần lượt từng câu với pitch/rate riêng, onItem theo thứ tự, onEnd một lần ở cuối", () => {
    const seen: number[] = [];
    const onEnd = vi.fn();
    speakSequence(items, null, { onItem: (i) => seen.push(i), onEnd });
    expect(spoken.map((u) => u.text)).toEqual(["A"]);
    expect(seen).toEqual([0]);
    spoken[0].onend?.();
    spoken[1].onend?.();
    expect(spoken.map((u) => [u.text, u.pitch, u.rate, u.lang])).toEqual([
      ["A", 1, 0.95, "ja-JP"],
      ["B", 1.3, 0.95, "ja-JP"],
      ["C", 0.8, 0.95, "ja-JP"],
    ]);
    expect(seen).toEqual([0, 1, 2]);
    expect(onEnd).not.toHaveBeenCalled();
    spoken[2].onend?.();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("stopSpeaking giữa chừng: onEnd một lần, không phát tiếp dù sự kiện đến muộn", () => {
    const onEnd = vi.fn();
    speakSequence(items, null, { onEnd });
    spoken[0].onend?.();
    stopSpeaking();
    expect(onEnd).toHaveBeenCalledTimes(1);
    spoken[1].onend?.();
    expect(spoken).toHaveLength(2);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("speak khác thay thế chuỗi: chuỗi kết thúc, không phát tiếp", () => {
    const onEnd = vi.fn();
    speakSequence(items, null, { onEnd });
    speak("X", null);
    expect(onEnd).toHaveBeenCalledTimes(1);
    spoken[0].onend?.();
    expect(spoken.map((u) => u.text)).toEqual(["A", "X"]);
  });

  it("lỗi ở một câu kết thúc cả chuỗi; câu rỗng bị bỏ, onItem giữ chỉ số gốc", () => {
    const onEnd = vi.fn();
    speakSequence(items, null, { onEnd });
    spoken[0].onerror?.();
    expect(onEnd).toHaveBeenCalledTimes(1);
    spoken[0].onend?.();
    expect(spoken).toHaveLength(1);

    const seen: number[] = [];
    speakSequence([{ text: "" }, { text: "Z" }], null, { onItem: (i) => seen.push(i) });
    expect(seen).toEqual([1]);
  });

  it("không có speechSynthesis hoặc không có câu nào: onEnd ngay", () => {
    const a = vi.fn();
    speakSequence([], null, { onEnd: a });
    expect(a).toHaveBeenCalledTimes(1);
    vi.stubGlobal("window", {});
    const b = vi.fn();
    speakSequence(items, null, { onEnd: b });
    expect(b).toHaveBeenCalledTimes(1);
  });
});

describe("speakSequence: đồng hồ canh khi onend không bắn", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("watchdogMs: tối thiểu 4 giây, dài hơn theo số ký tự và tốc độ", () => {
    expect(watchdogMs("あ", 1)).toBe(4000);
    expect(watchdogMs("あ".repeat(20), 1)).toBe(8000);
    expect(watchdogMs("あ".repeat(20), 0.5)).toBe(16000);
  });

  it("quá hạn thì sang câu kế, hết chuỗi thì onEnd một lần", () => {
    const onEnd = vi.fn();
    const seen: number[] = [];
    speakSequence([{ text: "A" }, { text: "B" }], null, { onItem: (i) => seen.push(i), onEnd });
    vi.advanceTimersByTime(3999);
    expect(spoken).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(spoken.map((u) => u.text)).toEqual(["A", "B"]);
    expect(seen).toEqual([0, 1]);
    vi.advanceTimersByTime(4000);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("onend đến đúng hạn thì không bị đếm lại; onend muộn sau đồng hồ không phát đôi", () => {
    speakSequence([{ text: "A" }, { text: "B" }, { text: "C" }], null);
    spoken[0].onend?.();
    vi.advanceTimersByTime(3000); // đồng hồ của A đã hủy, của B chưa tới hạn
    expect(spoken).toHaveLength(2);
    vi.advanceTimersByTime(1000); // B quá hạn
    expect(spoken.map((u) => u.text)).toEqual(["A", "B", "C"]);
    spoken[1].onend?.(); // B báo muộn
    spoken[1].onerror?.();
    expect(spoken).toHaveLength(3);
  });

  it("stopSpeaking hủy đồng hồ", () => {
    const onEnd = vi.fn();
    speakSequence([{ text: "A" }, { text: "B" }], null, { onEnd });
    stopSpeaking();
    vi.advanceTimersByTime(60000);
    expect(spoken).toHaveLength(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});

describe("speak: đồng hồ canh khi onend không bắn (CODE-09)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("quá hạn theo độ dài và tốc độ thì onEnd một lần; onend muộn không gọi lại", () => {
    const onEnd = vi.fn();
    const text = "あ".repeat(20); // 20 × 400ms / 0.9 ≈ 8889ms
    speak(text, null, { onEnd });
    vi.advanceTimersByTime(watchdogMs(text, 0.9) - 1);
    expect(onEnd).not.toHaveBeenCalled();
    const before = cancels;
    vi.advanceTimersByTime(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(cancels).toBe(before + 1); // câu kẹt bị hủy
    spoken[0].onend?.();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("onend đúng hạn hủy đồng hồ: không gọi onEnd lần hai, không đóng lượt sau", () => {
    const first = vi.fn();
    const second = vi.fn();
    speak("A", null, { onEnd: first });
    spoken[0].onend?.();
    speak("B", null, { onEnd: second });
    vi.advanceTimersByTime(3999);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(second).toHaveBeenCalledTimes(1);
  });
});
