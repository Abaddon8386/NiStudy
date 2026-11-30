"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { isLowPower, prefersReducedMotion } from "@/ui/motion/env";

interface LandingState {
  /** Được chạy chuyển động/clip (không reduced-motion, không máy yếu). */
  allowed: boolean;
}

const Ctx = createContext<LandingState>({ allowed: false });
export const useLanding = () => useContext(Ctx);

const PIN_QUERY = "(min-width: 1024px) and (min-height: 640px)";

/*
 * Sân khấu ghim (từ 1024px, có chuyển động): mọi cảnh `.sc` chồng nhau trong `.lp-scenes` (cao n * SPAN),
 * cảnh nào cũng `sticky` 100svh. Một vòng rAF đọc DUY NHẤT một getBoundingClientRect của `.lp-scenes` mỗi khung,
 * đổi sang "số cảnh dạng thực" f = đã cuộn / SPAN rồi ghi biến CSS cho từng cảnh:
 *   --r  tiến độ lộ cảnh (0..1), --e  bản làm mượt của --r (CSS dùng cho clip-path và scale),
 *   --o  tiến độ cảnh kế tiếp phủ lên cảnh này, --x  tiến độ chữ rời đi (xong TRƯỚC khi cảnh sau phủ tới).
 *   --w  độ hiện của chữ theo tiến độ lộ (chữ chỉ sáng khi cửa sổ clip đã phủ tới mép chữ).
 * Lịch (tính theo f, cảnh i): chữ rời [i+.30, i+.50]; cảnh i+1 lộ [i+.45, i+.95]; chữ cảnh mới vào khi lộ >= 85%.
 * Mọi hiệu ứng là CSS theo các biến đó, chỉ transform / opacity / clip-path.
 */
const EXIT_AT = 0.3;
const EXIT_LEN = 0.2;
const REVEAL_FROM = 0.55; // cảnh k bắt đầu lộ ở f = k - REVEAL_FROM
const REVEAL_LEN = 0.5;
const IN_AT = 0.85; // cửa sổ clip đã gần phủ kín, chữ vào không bị cắt mép
const TAIL = 0.5; // đoạn nghỉ cuối cho cảnh cuối (đơn vị SPAN), khớp CSS

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const fmt = (v: number) => String(Math.round(v * 1000) / 1000);

/**
 * Vỏ trang giới thiệu. Quyết định một lần có chạy chuyển động không (`data-fx`), có ghim cảnh không (`data-pin`)
 * và đánh dấu mỗi cảnh `.sc`: `data-near` (đủ gần để tải clip), `data-on` (đang thấy, không bị cảnh sau phủ kín)
 * và `data-in` (chữ đã vào). Reduced-motion/máy yếu/tắt JS: không gì chạy, cảnh xếp dọc, đủ nội dung.
 */
export function LandingShell({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLDivElement>(null);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAllowed(!prefersReducedMotion() && !isLowPower());
  }, []);

  useEffect(() => {
    const el = root.current;
    const wrap = el?.querySelector<HTMLElement>(".lp-scenes");
    if (!el || !wrap || !allowed) return;
    const scenes = [...wrap.querySelectorAll<HTMLElement>(":scope > .sc")];
    const n = scenes.length;
    const mq = matchMedia(PIN_QUERY);
    const ind = indicator.current;
    const indNum = ind?.querySelector<HTMLElement>("[data-ind-num]") ?? null;
    const indLabel = ind?.querySelector<HTMLElement>("[data-ind-label]") ?? null;
    let pin = mq.matches;
    let raf = 0;
    let lastIdx = -1;
    const last = new Map<string, string>();

    const set = (s: HTMLElement, i: number, name: string, v: number) => {
      const key = `${i}${name}`;
      const t = fmt(v);
      if (last.get(key) === t) return;
      last.set(key, t);
      s.style.setProperty(name, t);
    };

    const run = () => {
      raf = 0;
      const vh = innerHeight;
      if (!pin) {
        // Không ghim: cảnh xếp dọc; chỉ cần biết cảnh nào gần/đang thấy để tải và phát clip.
        const rects = scenes.map((s) => s.getBoundingClientRect());
        scenes.forEach((s, i) => {
          s.toggleAttribute("data-near", rects[i].top < vh * 0.6);
          s.toggleAttribute("data-on", rects[i].top < vh && rects[i].bottom > 0);
        });
        return;
      }
      const box = wrap.getBoundingClientRect();
      const span = (box.height - vh) / (n - 1 + TAIL);
      const s = Math.min(Math.max(-box.top, 0), box.height - vh);
      const f = span > 0 ? s / span : 0;
      scenes.forEach((sc, i) => {
        const r = i === 0 ? 1 : clamp01((f - (i - REVEAL_FROM)) / REVEAL_LEN);
        const e = r * r * (3 - 2 * r);
        const o = i === n - 1 ? 0 : clamp01((f - (i + 1 - REVEAL_FROM)) / REVEAL_LEN);
        const x = i === n - 1 ? 0 : clamp01((f - (i + EXIT_AT)) / EXIT_LEN);
        set(sc, i, "--r", r);
        set(sc, i, "--e", e);
        set(sc, i, "--o", o);
        set(sc, i, "--x", x);
        set(sc, i, "--w", clamp01((r - 0.8) / 0.15));
        if (r >= IN_AT) sc.setAttribute("data-in", "");
        sc.toggleAttribute("data-near", f - i > -0.75 && f - i < 1.3); // tải clip ngay trước khi cảnh bắt đầu lộ
        sc.toggleAttribute("data-on", r > 0.02 && o < 0.98);
      });
      if (ind) {
        const live = box.top <= 0 && box.bottom >= vh * 0.5;
        ind.toggleAttribute("data-live", live);
        const idx = Math.min(n - 1, Math.max(0, Math.round(f)));
        if (idx !== lastIdx) {
          lastIdx = idx;
          if (indNum) indNum.textContent = `${String(idx + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
          if (indLabel) indLabel.textContent = scenes[idx].dataset.label ?? "";
        }
      }
    };
    const tick = () => {
      if (!raf) raf = requestAnimationFrame(run);
    };

    const apply = () => {
      pin = mq.matches;
      el.toggleAttribute("data-pin", pin);
      wrap.style.setProperty("--n", String(n));
      if (!pin) {
        scenes.forEach((sc) => {
          for (const v of ["--r", "--e", "--o", "--x", "--w"]) sc.style.removeProperty(v);
          sc.removeAttribute("data-in");
        });
        last.clear();
      }
      lastIdx = -1;
      // Hai khung: khung đầu vẽ trạng thái "chữ chưa vào", khung sau bật `data-in` để hoạt ảnh chạy.
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        raf = 0;
        run();
      });
    };
    apply();

    // Bàn phím: tab vào nút của cảnh chưa hiện thì cuộn tới đúng cảnh đó.
    const onFocusIn = (ev: FocusEvent) => {
      if (!pin) return;
      const target = ev.target as HTMLElement;
      const i = scenes.findIndex((s) => s.contains(target));
      if (i < 0) return;
      const box = wrap.getBoundingClientRect();
      const span = (box.height - innerHeight) / (n - 1 + TAIL);
      const f = Math.max(0, -box.top) / span;
      if (f > i - 0.02 && f < i + 0.3) return;
      scrollTo({ top: scrollY + box.top + (i + 0.1) * span, behavior: "instant" });
    };
    wrap.addEventListener("focusin", onFocusIn);
    addEventListener("scroll", tick, { passive: true });
    addEventListener("resize", tick);
    mq.addEventListener("change", apply);
    return () => {
      wrap.removeEventListener("focusin", onFocusIn);
      removeEventListener("scroll", tick);
      removeEventListener("resize", tick);
      mq.removeEventListener("change", apply);
      cancelAnimationFrame(raf);
      el.removeAttribute("data-pin");
    };
  }, [allowed]);

  return (
    <Ctx.Provider value={{ allowed }}>
      <div ref={root} className="lp" data-fx={allowed ? "" : undefined}>
        {allowed ? (
          <div ref={indicator} className="lp-ind" aria-hidden="true">
            <span data-ind-num>01 / 06</span>
            <span className="lp-ind-dot" />
            <span data-ind-label />
          </div>
        ) : null}
        {children}
      </div>
    </Ctx.Provider>
  );
}
