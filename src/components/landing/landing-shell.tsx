"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { isLowPower, prefersReducedMotion } from "@/ui/motion/env";

interface LandingState {
  /** Được chạy chuyển động/clip (không reduced-motion, không máy yếu). */
  allowed: boolean;
  paused: boolean;
}

const Ctx = createContext<LandingState>({ allowed: false, paused: false });
export const useLanding = () => useContext(Ctx);

/**
 * Vỏ trang giới thiệu. Quyết định một lần có chạy chuyển động không (`data-fx`), giữ nút dừng chuyển động
 * (WCAG 2.2.2) và đánh dấu mỗi cảnh `.sc`: `data-near` (đủ gần để tải clip) và `data-on` (đang thấy, không bị
 * cảnh sau phủ lên) để clip chỉ phát khi cần. Reduced-motion/máy yếu: không gì chạy, chỉ còn ảnh tĩnh.
 */
export function LandingShell({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [allowed, setAllowed] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAllowed(!prefersReducedMotion() && !isLowPower());
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el || !allowed) return;
    const scenes = [...el.querySelectorAll<HTMLElement>(".sc")];
    let raf = 0;
    const run = () => {
      raf = 0;
      const vh = innerHeight;
      scenes.forEach((s, i) => {
        const r = s.getBoundingClientRect();
        const next = scenes[i + 1]?.getBoundingClientRect();
        const covered = !!next && next.top <= 1;
        s.toggleAttribute("data-near", r.top < vh * 0.6);
        s.toggleAttribute("data-on", r.top < vh && r.bottom > 0 && !covered);
      });
    };
    const tick = () => {
      if (!raf) raf = requestAnimationFrame(run);
    };
    run();
    addEventListener("scroll", tick, { passive: true });
    addEventListener("resize", tick);
    return () => {
      removeEventListener("scroll", tick);
      removeEventListener("resize", tick);
      cancelAnimationFrame(raf);
    };
  }, [allowed]);

  return (
    <Ctx.Provider value={{ allowed, paused }}>
      <div ref={root} className="lp" data-fx={allowed ? "" : undefined} data-paused={paused ? "" : undefined}>
        {allowed ? (
          <button type="button" className="lp-pause press" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
            {paused ? "Phát chuyển động" : "Dừng chuyển động"}
          </button>
        ) : null}
        {children}
      </div>
    </Ctx.Provider>
  );
}
