/** Hình học pháo hoa (hàm thuần, để test). Đơn vị: toạ độ viewBox của SVG. */

export interface Ray {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const round = (n: number) => Math.round(n * 10) / 10;

/** `n` tia toả đều quanh tâm (cx, cy), từ bán kính `inner` ra `outer`; tia đầu chĩa thẳng lên. */
export function burstRays(cx: number, cy: number, n: number, inner: number, outer: number): Ray[] {
  const out: Ray[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    out.push({ x1: round(cx + c * inner), y1: round(cy + s * inner), x2: round(cx + c * outer), y2: round(cy + s * outer) });
  }
  return out;
}

/** Điểm quyết định có bắn pháo hoa ở trắc nghiệm: từ 80 % số câu trở lên (8/10). */
export function isCelebrationScore(correct: number, total: number): boolean {
  return total > 0 && correct * 10 >= total * 8;
}
