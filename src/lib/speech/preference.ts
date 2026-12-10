import { DEFAULT_VOICE_STYLE, isVoiceStyleId, type VoiceStyleId } from "./voice-style";
import type { VoiceRef } from "./voice-select";

/** Tùy chọn thiết bị "Tự phát âm khi lật thẻ" (FR-C2): chỉ lưu trong localStorage, không lên máy chủ. */
export const AUTO_SPEAK_KEY = "nihongo:auto-speak";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function defaultStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Mặc định tắt; mọi lỗi đọc (chế độ riêng tư, bị chặn) coi như tắt. */
export function readAutoSpeak(storage: StorageLike | null = defaultStorage()): boolean {
  try {
    return storage?.getItem(AUTO_SPEAK_KEY) === "1";
  } catch {
    return false;
  }
}

/** Trả true nếu ghi được. */
export function writeAutoSpeak(value: boolean, storage: StorageLike | null = defaultStorage()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(AUTO_SPEAK_KEY, value ? "1" : "0");
    return true;
  } catch {
    return false;
  }
}

// ---- Giọng đọc (V1): tùy chọn thiết bị, localStorage, không lên máy chủ, không xóa khi đăng xuất. ----

export const VOICE_KEY = "nihongo:voice";
export const VOICE_STYLE_KEY = "nihongo:voice-style";
export const PER_SPEAKER_KEY = "nihongo:voice-per-speaker";
/** Dàn giọng nhân vật VOICEVOX cho Nghe/Kaiwa: "a" | "b" | "c" hoặc "device" (giọng của máy). Tùy chọn thiết bị. */
export const VOICE_CAST_KEY = "nihongo:voice-cast";
export type VoiceCastChoice = "a" | "b" | "c" | "device";
export const DEFAULT_VOICE_CAST: VoiceCastChoice = "a";
export const isVoiceCastChoice = (v: unknown): v is VoiceCastChoice => v === "a" || v === "b" || v === "c" || v === "device";
/** Sự kiện cùng tab khi đổi một tùy chọn giọng (sự kiện `storage` chỉ bắn ở tab khác). */
export const VOICE_PREF_EVENT = "nihongo:voice-pref-change";

// Bản trong bộ nhớ khi localStorage không ghi được, để lựa chọn vẫn có tác dụng trong phiên.
const memory: { voice?: VoiceRef | null; style?: VoiceStyleId; perSpeaker?: boolean; cast?: VoiceCastChoice } = {};

function rawGet(key: string): string | null {
  try {
    return defaultStorage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function rawSet(key: string, value: string | null): boolean {
  try {
    const s = defaultStorage();
    if (!s) return false;
    if (value === null) (s as Storage).removeItem(key);
    else s.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function notify() {
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") window.dispatchEvent(new Event(VOICE_PREF_EVENT));
}

/** Giọng đã chọn (`voiceURI` kèm `name` dự phòng); dữ liệu hỏng coi như chưa chọn. */
export function parseVoiceRef(raw: string | null): VoiceRef | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<VoiceRef> | null;
    if (v && typeof v.voiceURI === "string" && v.voiceURI) return { voiceURI: v.voiceURI, name: typeof v.name === "string" ? v.name : "" };
  } catch {
    /* hỏng */
  }
  return null;
}

export function readVoiceRef(): VoiceRef | null {
  if (memory.voice !== undefined) return memory.voice;
  return parseVoiceRef(rawGet(VOICE_KEY));
}

/** `null` = quay về giọng tự chọn. */
export function writeVoiceRef(ref: VoiceRef | null): void {
  const ok = rawSet(VOICE_KEY, ref ? JSON.stringify(ref) : null);
  memory.voice = ok ? undefined : ref;
  notify();
}

export function readVoiceStyleId(): VoiceStyleId {
  if (memory.style !== undefined) return memory.style;
  const raw = rawGet(VOICE_STYLE_KEY);
  return isVoiceStyleId(raw) ? raw : DEFAULT_VOICE_STYLE;
}

export function writeVoiceStyleId(id: VoiceStyleId): void {
  memory.style = rawSet(VOICE_STYLE_KEY, id) ? undefined : id;
  notify();
}

/** "Mỗi nhân vật một giọng": mặc định bật. */
export function readPerSpeaker(): boolean {
  if (memory.perSpeaker !== undefined) return memory.perSpeaker;
  return rawGet(PER_SPEAKER_KEY) !== "0";
}

export function writePerSpeaker(on: boolean): void {
  memory.perSpeaker = rawSet(PER_SPEAKER_KEY, on ? "1" : "0") ? undefined : on;
  notify();
}

export function readVoiceCast(): VoiceCastChoice {
  if (memory.cast !== undefined) return memory.cast;
  const raw = rawGet(VOICE_CAST_KEY);
  return isVoiceCastChoice(raw) ? raw : DEFAULT_VOICE_CAST;
}

export function writeVoiceCast(cast: VoiceCastChoice): void {
  memory.cast = rawSet(VOICE_CAST_KEY, cast) ? undefined : cast;
  notify();
}

/** CHỈ CHO TEST. */
export function resetVoicePrefMemoryForTest() {
  delete memory.voice;
  delete memory.style;
  delete memory.perSpeaker;
  delete memory.cast;
}
