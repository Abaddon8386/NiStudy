import { readVoiceRef, VOICE_PREF_EVENT, VOICE_KEY } from "./preference";
import { japaneseVoices, resolveVoice } from "./voice-select";

export type VoiceStatus = "checking" | "ready" | "unsupported" | "no-voice";
export interface VoiceState {
  status: VoiceStatus;
  /** Giọng dùng thực tế: giọng người học đã chọn nếu còn trên máy, không thì giọng tự chọn. */
  voice: SpeechSynthesisVoice | null;
  /** Mọi giọng tiếng Nhật của thiết bị, theo thứ tự của trình duyệt. */
  voices: SpeechSynthesisVoice[];
}

/** Chờ tối đa bấy lâu cho danh sách giọng nạp chậm (Chrome, Safari) rồi mới kết luận không có giọng. */
export const VOICE_WAIT_MS = 1500;

const CHECKING: VoiceState = { status: "checking", voice: null, voices: [] };
const SERVER: VoiceState = CHECKING;
let state: VoiceState = CHECKING;
let started = false;
let timedOut = false;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

const sameVoice = (a: SpeechSynthesisVoice | null, b: SpeechSynthesisVoice | null) =>
  a === b || (!!a && !!b && a.voiceURI === b.voiceURI && a.name === b.name);
const sameList = (a: SpeechSynthesisVoice[], b: SpeechSynthesisVoice[]) =>
  a.length === b.length && a.every((v, i) => sameVoice(v, b[i]));

function set(next: VoiceState) {
  if (next.status === state.status && sameVoice(next.voice, state.voice) && sameList(next.voices, state.voices)) return;
  state = next;
  listeners.forEach((l) => l());
}

function evaluate() {
  const synth = window.speechSynthesis;
  const all = synth.getVoices();
  const voice = resolveVoice(all, readVoiceRef());
  if (voice) set({ status: "ready", voice, voices: japaneseVoices(all) });
  else if (timedOut) set({ status: "no-voice", voice: null, voices: [] });
}

function onStorage(e: StorageEvent) {
  if (e.key === null || e.key === VOICE_KEY) evaluate();
}

function start() {
  if (started) return;
  started = true;
  if (typeof window === "undefined" || !window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") {
    set({ status: "unsupported", voice: null, voices: [] });
    return;
  }
  const synth = window.speechSynthesis;
  synth.addEventListener?.("voiceschanged", evaluate);
  // Đổi giọng ở Cài đặt (cùng tab) hoặc ở tab khác.
  window.addEventListener(VOICE_PREF_EVENT, evaluate);
  window.addEventListener("storage", onStorage);
  timer = setTimeout(() => {
    timedOut = true;
    evaluate();
  }, VOICE_WAIT_MS);
  evaluate();
}

export const voiceStore = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    start();
    return () => {
      listeners.delete(cb);
    };
  },
  getSnapshot: () => state,
  getServerSnapshot: () => SERVER,
};

/** CHỈ CHO TEST: đưa store về trạng thái ban đầu (hủy hẹn giờ, bỏ listener, quên đã khởi động). */
export function resetVoiceStoreForTest() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (typeof window !== "undefined") {
    window.speechSynthesis?.removeEventListener?.("voiceschanged", evaluate);
    window.removeEventListener?.(VOICE_PREF_EVENT, evaluate);
    window.removeEventListener?.("storage", onStorage);
  }
  state = CHECKING;
  started = false;
  timedOut = false;
  listeners.clear();
}
