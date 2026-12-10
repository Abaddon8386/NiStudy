import { isJapaneseLang, pickJapaneseVoice, type VoiceLike } from "./pick-voice";

export interface VoiceRef {
  voiceURI: string;
  name: string;
}

export type VoiceWithUri = VoiceLike & { voiceURI: string };

/** Chỉ các giọng tiếng Nhật, giữ thứ tự gốc của trình duyệt. */
export function japaneseVoices<T extends VoiceLike>(voices: readonly T[]): T[] {
  return voices.filter((v) => isJapaneseLang(v.lang));
}

/**
 * Giọng dùng thực tế: giọng đã lưu (khớp `voiceURI`, không thì khớp `name`) nếu còn trên máy,
 * không thì `pickJapaneseVoice`. Không có giọng ja thì null.
 */
export function resolveVoice<T extends VoiceWithUri>(voices: readonly T[], saved: VoiceRef | null): T | null {
  const ja = japaneseVoices(voices);
  if (saved) {
    const hit = ja.find((v) => v.voiceURI === saved.voiceURI) ?? (saved.name ? ja.find((v) => v.name === saved.name) : undefined);
    if (hit) return hit;
  }
  return pickJapaneseVoice(ja);
}

/**
 * Gán giọng cho từng nhân vật theo thứ tự `speakerIds`. Nhân vật đầu dùng giọng đã chọn; các nhân vật sau lấy
 * lần lượt các giọng ja còn lại theo thứ tự ổn định (xếp theo `voiceURI`), hết thì quay vòng.
 * Tắt công tắc hoặc máy chỉ có một giọng thì mọi nhân vật dùng giọng đã chọn (bài nghe vẫn phân biệt bằng cao độ).
 */
export function assignSpeakerVoices<T extends VoiceWithUri>(
  speakerIds: readonly string[],
  voices: readonly T[],
  chosen: T | null,
  enabled: boolean,
): Map<string, T | null> {
  const out = new Map<string, T | null>();
  const ja = japaneseVoices(voices);
  if (!enabled || !chosen || ja.length < 2) {
    for (const id of speakerIds) out.set(id, chosen);
    return out;
  }
  const rest = ja.filter((v) => v.voiceURI !== chosen.voiceURI).sort((a, b) => (a.voiceURI < b.voiceURI ? -1 : a.voiceURI > b.voiceURI ? 1 : 0));
  const order = [chosen, ...rest];
  [...new Set(speakerIds)].forEach((id, i) => out.set(id, order[i % order.length]));
  return out;
}

/** Giọng cần mạng: trình duyệt báo không chạy cục bộ (vd giọng Natural của Edge). */
export function needsNetwork(v: Pick<VoiceLike, "localService">): boolean {
  return !v.localService;
}
