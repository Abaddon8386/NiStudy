/**
 * Kiểu giọng (V1): chỉ chỉnh cao độ và tốc độ của giọng tiếng Nhật có sẵn trên thiết bị, không tạo giọng mới.
 * Mỗi máy có giọng khác nhau nên cùng một kiểu nghe khác nhau ở mỗi máy.
 */
export type VoiceStyleId = "natural" | "child" | "cute" | "deep" | "clear";

export interface VoiceStyle {
  id: VoiceStyleId;
  label: string;
  hint: string;
  /** Hệ số nhân với cao độ gốc của câu (người nói 1.0/1.3/0.8 ở bài nghe; không có thì gốc là 1.0). */
  pitch: number;
  /** Hệ số nhân với tốc độ gốc của câu (mặc định 0.9; bài nghe chọn 0.75 hoặc 0.95). */
  rate: number;
}

/** Bảng kiểu giọng. Hệ số 1 = không đổi. Thứ tự là thứ tự hiện ở Cài đặt. */
export const VOICE_STYLES: readonly VoiceStyle[] = [
  { id: "natural", label: "Tự nhiên", hint: "Giữ nguyên giọng của máy.", pitch: 1, rate: 1 },
  { id: "child", label: "Trẻ con", hint: "Cao và hơi nhanh.", pitch: 1.5, rate: 1.05 },
  { id: "cute", label: "Dễ thương", hint: "Hơi cao, nhẹ nhàng.", pitch: 1.25, rate: 0.95 },
  { id: "deep", label: "Trầm", hint: "Thấp hơn, điềm đạm.", pitch: 0.7, rate: 0.95 },
  { id: "clear", label: "Chậm rõ", hint: "Chậm để nghe rõ từng âm.", pitch: 1, rate: 0.8 },
];

export const DEFAULT_VOICE_STYLE: VoiceStyleId = "natural";

/** Khoảng hợp lệ của Web Speech là pitch 0–2, rate 0.1–10; kẹp hẹp hơn để vẫn nghe được. */
export const PITCH_RANGE = { min: 0.1, max: 2 } as const;
export const RATE_RANGE = { min: 0.5, max: 1.5 } as const;

/** Tốc độ gốc khi câu không nêu (khớp `speak`). */
export const BASE_RATE = 0.9;

export function isVoiceStyleId(v: unknown): v is VoiceStyleId {
  return VOICE_STYLES.some((s) => s.id === v);
}

export function getVoiceStyle(id: VoiceStyleId): VoiceStyle {
  return VOICE_STYLES.find((s) => s.id === id) ?? VOICE_STYLES[0];
}

const clamp = (n: number, r: { min: number; max: number }) => Math.min(r.max, Math.max(r.min, n));

/**
 * Kết hợp kiểu giọng với cao độ/tốc độ của câu bằng PHÉP NHÂN, để hai lựa chọn không ghi đè nhau:
 * pitch = gốc × kiểu, rate = gốc × kiểu, rồi kẹp. Ví dụ "Chậm rõ" (×0.8) với tốc độ Chậm của trang nghe (0.75) ra 0.6.
 * Kiểu "Tự nhiên" và câu không nêu cao độ thì không đặt `pitch` (để giọng dùng mặc định).
 */
export function applyVoiceStyle(
  styleId: VoiceStyleId,
  base: { pitch?: number; rate?: number },
): { pitch?: number; rate: number } {
  const style = getVoiceStyle(styleId);
  const rate = clamp((base.rate ?? BASE_RATE) * style.rate, RATE_RANGE);
  if (base.pitch === undefined && style.pitch === 1) return { rate };
  return { pitch: clamp((base.pitch ?? 1) * style.pitch, PITCH_RANGE), rate };
}

/** Câu mẫu của nút "Nghe thử". */
export const VOICE_SAMPLE_TEXT = "こんにちは、いっしょに べんきょうしましょう";
