"use client";

import { useEffect, type RefObject } from "react";
import { prefersReducedMotion } from "@/ui/motion/env";

/** Một vòng rAF dùng chung cho mọi cảnh theo cuộn của trang giới thiệu. */
const subs = new Set<() => void>();
let ticking = false;

function schedule() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    subs.forEach((fn) => fn());
  });
}

function subscribe(fn: () => void): () => void {
  if (subs.size === 0) {
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
  }
  subs.add(fn);
  fn();
  return () => {
    subs.delete(fn);
    if (subs.size === 0) {
      removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
    }
  };
}

export const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

/** Tiến độ của một khối cao hơn màn hình: 0 khi đỉnh chạm đỉnh màn, 1 khi đáy chạm đáy màn. */
export function pinnedProgress(top: number, height: number, viewport: number): number {
  const span = height - viewport;
  return span <= 0 ? 0 : clamp01((0 - top) / span);
}

/** Tiến độ của một khối thường khi đi qua màn hình: 0 ở 85% chiều cao màn, 1 ở 25%. */
export function passProgress(top: number, viewport: number): number {
  return clamp01((viewport * 0.85 - top) / (viewport * 0.6));
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Vị trí khung (0..n-1, số thực) của cuộn phim theo tiến độ `p`. Mỗi khung dừng lại một lúc
 * (đoạn giữa) rồi mới trượt sang khung kế bằng easing, để đọc được từng khung.
 */
export function heroFrame(p: number, n: number): number {
  if (n < 2) return 0;
  const t = clamp01(p) * (n - 1);
  const i = Math.min(n - 2, Math.floor(t));
  return i + easeInOut(clamp01((t - i - 0.3) / 0.4));
}

/** Pha trộn hai màu `#rrggbb` hoặc `#rgb` (CSS đã nén hay viết gọn) (t=0 là a, t=1 là b). */
export function mixHex(a: string, b: string, t: number): string {
  const full = (h: string) => (h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h);
  const ch = (h: string, k: number) => parseInt(full(h).slice(1 + k * 2, 3 + k * 2), 16);
  let out = "#";
  for (let k = 0; k < 3; k++) {
    out += Math.round(ch(a, k) + (ch(b, k) - ch(a, k)) * clamp01(t)).toString(16).padStart(2, "0");
  }
  return out;
}

/** Màu tại vị trí khung `f` trong danh sách màu của từng khung. */
export function toneAt(tones: string[], f: number): string {
  const i = Math.min(tones.length - 2, Math.max(0, Math.floor(f)));
  return tones.length < 2 ? tones[0] : mixHex(tones[i], tones[i + 1], f - i);
}

/**
 * Gắn cảnh theo cuộn vào `ref`: khi được phép (không reduced-motion và `when()` đúng), đặt
 * `data-live` trên phần tử và gọi `onFrame(el)` mỗi khung khi cuộn. Không JS hoặc reduced-motion:
 * không làm gì, CSS giữ bố cục tĩnh đọc được đủ.
 */
export function useScrollScene<T extends HTMLElement>(
  ref: RefObject<T | null>,
  onFrame: (el: T) => void,
  when: () => boolean = () => true,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || !when()) return;
    el.dataset.live = "";
    const off = subscribe(() => onFrame(el));
    return () => {
      off();
      delete el.dataset.live;
    };
    // onFrame/when là hàm tĩnh của từng cảnh; chỉ gắn một lần.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);
}
