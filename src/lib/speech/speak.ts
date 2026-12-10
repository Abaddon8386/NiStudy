import { readVoiceStyleId } from "./preference";
import { applyVoiceStyle } from "./voice-style";

export interface SpeakOptions {
  /** Gọi khi phát xong, bị cắt (lượt khác thay thế) hoặc lỗi. */
  onEnd?: () => void;
  /** Cao độ gốc (0..2); bỏ trống thì dùng mặc định của giọng. Kiểu giọng đã chọn được NHÂN vào (xem `applyVoiceStyle`). */
  pitch?: number;
  /** Tốc độ gốc; mặc định 0.9. Kiểu giọng đã chọn được NHÂN vào. */
  rate?: number;
}

/** Một câu trong chuỗi phát nối tiếp. */
export interface SpeakItem {
  text: string;
  pitch?: number;
  rate?: number;
  /** Giọng riêng của câu (nhân vật); bỏ trống thì dùng giọng truyền cho `speakSequence`. */
  voice?: SpeechSynthesisVoice | null;
}

export interface SequenceOptions {
  /** Gọi ngay trước khi câu thứ `index` (theo mảng truyền vào) bắt đầu phát. */
  onItem?: (index: number) => void;
  /** Gọi đúng một lần khi phát hết, bị dừng/thay thế hoặc lỗi. */
  onEnd?: () => void;
}


interface Turn {
  id: number;
  onEnd?: () => void;
  /** Đồng hồ canh câu đang phát (chuỗi nghe), xóa khi lượt kết thúc. */
  timer?: ReturnType<typeof setTimeout>;
}

const WATCHDOG_MIN_MS = 4000;
const WATCHDOG_MS_PER_CHAR = 400;

/** Hạn chờ `onend` của một câu: max(4 giây, số ký tự × 400ms / tốc độ). Quá hạn thì coi như đã xong. */
export function watchdogMs(text: string, rate: number): number {
  return Math.max(WATCHDOG_MIN_MS, (text.length * WATCHDOG_MS_PER_CHAR) / (rate > 0 ? rate : 1));
}

// Lượt đang phát (cấp module). Mỗi lượt chỉ gọi onEnd đúng một lần; sự kiện của lượt cũ đến muộn
// (sau cancel) hoặc không bao giờ đến (Safari) không ảnh hưởng lượt mới.
let current: Turn | null = null;
let nextId = 0;

function finish(turn: Turn) {
  if (current?.id !== turn.id) return;
  current = null;
  clearTimeout(turn.timer);
  turn.onEnd?.();
}

/**
 * Phát `text` bằng giọng đã chọn. Phải gọi ngay trong thao tác bấm/phím (iOS chặn phát tự động).
 * Lượt đang phát (nếu có) được báo kết thúc ngay (đồng bộ) rồi bị hủy. Không có speechSynthesis thì
 * không làm gì (và gọi onEnd).
 */
export function speak(text: string, voice: SpeechSynthesisVoice | null, options: SpeakOptions = {}): void {
  const synth = typeof window === "undefined" ? undefined : window.speechSynthesis;
  if (!synth || !text) {
    options.onEnd?.();
    return;
  }
  if (current) finish(current);
  const turn: Turn = { id: ++nextId, onEnd: options.onEnd };
  current = turn;
  try {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ja-JP";
    if (voice) u.voice = voice;
    const p = applyVoiceStyle(readVoiceStyleId(), options);
    u.rate = p.rate;
    if (p.pitch !== undefined) u.pitch = p.pitch;
    u.onend = () => finish(turn);
    u.onerror = () => finish(turn);
    synth.speak(u);
  } catch {
    finish(turn);
  }
}

/**
 * Phát nối tiếp các câu (hội thoại) như MỘT lượt: dừng bằng `stopSpeaking()`, bị `speak`/chuỗi khác thay
 * thế thì kết thúc (onEnd một lần). Câu rỗng bị bỏ qua nhưng `onItem` vẫn dùng chỉ số trong mảng gốc.
 * Lỗi ở một câu kết thúc cả chuỗi. Cũng phải gọi ngay trong thao tác bấm.
 */
export function speakSequence(items: SpeakItem[], voice: SpeechSynthesisVoice | null, options: SequenceOptions = {}): void {
  const synth = typeof window === "undefined" ? undefined : window.speechSynthesis;
  const queue = items.map((it, index) => ({ it, index })).filter((x) => x.it.text);
  if (!synth || queue.length === 0) {
    options.onEnd?.();
    return;
  }
  if (current) finish(current);
  const turn: Turn = { id: ++nextId, onEnd: options.onEnd };
  current = turn;
  const play = (n: number) => {
    if (current?.id !== turn.id) return;
    if (n >= queue.length) {
      finish(turn);
      return;
    }
    const { it, index } = queue[n];
    try {
      options.onItem?.(index);
      const u = new SpeechSynthesisUtterance(it.text);
      u.lang = "ja-JP";
      const v = it.voice === undefined ? voice : it.voice;
      if (v) u.voice = v;
      const p = applyVoiceStyle(readVoiceStyleId(), it);
      const rate = p.rate;
      u.rate = rate;
      if (p.pitch !== undefined) u.pitch = p.pitch;
      // Mỗi câu chỉ tiến một lần: onend, hoặc đồng hồ canh khi onend không bắn (Safari).
      let advanced = false;
      const next = () => {
        if (advanced) return;
        advanced = true;
        clearTimeout(turn.timer);
        play(n + 1);
      };
      u.onend = next;
      u.onerror = () => {
        if (advanced) return; // lỗi muộn của câu đã được đồng hồ bỏ qua
        advanced = true;
        finish(turn);
      };
      turn.timer = setTimeout(next, watchdogMs(it.text, rate));
      synth.speak(u);
    } catch {
      finish(turn);
    }
  };
  try {
    synth.cancel();
  } catch {
    /* bỏ qua */
  }
  play(0);
}

/**
 * Dừng phát: báo kết thúc lượt đang phát (đồng bộ, để các nút trở về bình thường) rồi gọi
 * speechSynthesis.cancel(). Không có lượt hay không có speechSynthesis thì không làm gì thêm.
 */
export function stopSpeaking(): void {
  const synth = typeof window === "undefined" ? undefined : window.speechSynthesis;
  if (current) finish(current);
  try {
    synth?.cancel();
  } catch {
    /* bỏ qua */
  }
}
