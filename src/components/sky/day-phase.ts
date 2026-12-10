/** Pha trong ngày theo giờ máy người dùng (brief UI v3): bình minh 5–10h, ngày 10–16h, chiều 16–19h, đêm 19–5h. */
export type DayPhase = "dawn" | "day" | "dusk" | "night";

/** `hour` 0–23 (số lẻ làm tròn xuống; ngoài khoảng thì lấy theo modulo 24). */
export function dayPhase(hour: number): DayPhase {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h < 10) return "dawn";
  if (h >= 10 && h < 16) return "day";
  if (h >= 16 && h < 19) return "dusk";
  return "night";
}

/** Chữ đặt trên trời: đêm thì chữ sáng, còn lại chữ mực. */
export function phaseIsDark(phase: DayPhase): boolean {
  return phase === "night";
}
