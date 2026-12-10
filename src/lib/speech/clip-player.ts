import { openTurn, speakItemOnce, speakSequence, type SpeakItem } from "./speak";

/** Một câu trong chuỗi: file dựng sẵn (nếu có) và cách đọc dự phòng bằng giọng máy. */
export interface ClipItem {
  /** Đường dẫn file âm thanh; null/bỏ trống thì đọc thẳng bằng giọng máy. */
  url?: string | null;
  fallback: SpeakItem;
}

export interface ClipSequenceOptions {
  onItem?: (index: number) => void;
  onEnd?: () => void;
}

export const CLIP_RATE = { min: 0.5, max: 1.5 } as const;

/** Tốc độ phát file: kẹp vào [0.5, 1.5]; giữ cao độ (preservesPitch). */
export function clipRate(rate: number | undefined): number {
  const r = rate && rate > 0 ? rate : 1;
  return Math.min(CLIP_RATE.max, Math.max(CLIP_RATE.min, r));
}

/**
 * Phát nối tiếp các câu như MỘT lượt (cùng quy tắc với `speakSequence`: dừng bằng `stopSpeaking()`, lượt khác thay thế thì
 * kết thúc; onEnd đúng một lần). Câu có `url` phát bằng HTMLAudioElement (tốc độ qua playbackRate, cao độ giữ nguyên); file lỗi,
 * không tải được hoặc bị chặn thì CÂU ĐÓ rơi về giọng máy (`fallback`), chuỗi không treo. Mở khóa phát tiếng bằng thao tác bấm:
 * dùng MỘT phần tử Audio cho cả chuỗi (iOS) và tải trước câu kế bằng phần tử thứ hai. Phải gọi trong thao tác bấm.
 */
export function playClipSequence(items: ClipItem[], rate: number | undefined, options: ClipSequenceOptions = {}): void {
  // Không có file nào (giọng của máy): đúng đường phát cũ của giọng máy.
  if (!items.some((it) => it.url)) {
    speakSequence(items.map((it) => it.fallback), null, options);
    return;
  }
  const queue = items.map((it, index) => ({ it, index })).filter((x) => x.it.url || x.it.fallback.text);
  const turn = openTurn(options.onEnd);
  if (queue.length === 0) {
    turn.end();
    return;
  }
  const audio = typeof Audio === "undefined" ? null : new Audio();
  const warm = typeof Audio === "undefined" ? null : new Audio();
  if (warm) warm.preload = "auto";
  let cancelItem: (() => void) | null = null;
  let stopped = false;

  turn.setCancel(() => {
    stopped = true;
    cancelItem?.();
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
    }
    if (warm) warm.removeAttribute("src");
  });

  const play = (n: number) => {
    if (stopped || !turn.isCurrent()) return;
    if (n >= queue.length) {
      turn.end();
      return;
    }
    const { it, index } = queue[n];
    options.onItem?.(index);
    let advanced = false;
    const next = () => {
      if (advanced || stopped) return;
      advanced = true;
      cancelItem = null;
      play(n + 1);
    };
    const viaVoice = () => {
      if (advanced || stopped) return;
      cancelItem = speakItemOnce(it.fallback, it.fallback.voice ?? null, next);
    };
    if (!it.url || !audio) {
      viaVoice();
      return;
    }
    // Tải trước câu kế (cache trình duyệt) trong lúc câu này đang phát.
    const upcoming = queue[n + 1]?.it.url;
    if (warm && upcoming) warm.src = upcoming;
    audio.onended = next;
    audio.onerror = () => {
      audio.onended = null;
      audio.onerror = null;
      viaVoice();
    };
    try {
      // Nạp src đặt lại playbackRate về defaultPlaybackRate, nên đặt cả hai.
      const r = clipRate(it.fallback.rate ?? rate);
      audio.defaultPlaybackRate = r;
      audio.src = it.url;
      audio.playbackRate = r;
      audio.preservesPitch = true;
      const p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          if (stopped || advanced) return;
          audio.onended = null;
          audio.onerror = null;
          viaVoice();
        });
      }
    } catch {
      viaVoice();
    }
  };
  play(0);
}

/** Phát một câu (nút loa, mẫu): như chuỗi một phần tử. */
export function playClip(item: ClipItem, rate: number | undefined, onEnd?: () => void): void {
  playClipSequence([item], rate, { onEnd });
}
