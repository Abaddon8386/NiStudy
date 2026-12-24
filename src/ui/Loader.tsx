"use client";

import { useEffect, useState } from "react";
import { isLowPower, prefersReducedMotion } from "./motion/env";
import { LOADER_TIPS, nextTipIndex } from "./loader-tips";
import { toneClass, toneEdge, type SkillTone } from "./skills";

// Ba khối kỹ năng (đọc, nghe, nói) nảy lần lượt như nút lún. Chỉ transform/opacity; CSS ở ui.css (`.ld-*`).
const CUBES: readonly { glyph: string; tone: SkillTone }[] = [
  { glyph: "読", tone: "umber" },
  { glyph: "聞", tone: "sky" },
  { glyph: "話", tone: "plum" },
];

const TIP_MS = 2400;
let shown = 0; // mỗi lần hiện bắt đầu ở một mẹo khác nhau

export function Loader({ variant = "inline", className }: { variant?: "page" | "inline"; className?: string }) {
  const [tip, setTip] = useState(0);
  useEffect(() => {
    // Sau mount (SSR luôn hiện mẹo đầu nên không lệch hydrate).
    const start = shown % LOADER_TIPS.length;
    shown += 1;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTip(start);
    if (prefersReducedMotion() || isLowPower()) return;
    const id = window.setInterval(() => setTip((t) => nextTipIndex(t)), TIP_MS);
    return () => window.clearInterval(id);
  }, []);

  const t = LOADER_TIPS[tip];
  return (
    <div
      role="status"
      aria-live="polite"
      data-loader={variant}
      className={["ld-root flex flex-col items-center justify-center text-center", variant === "page" ? "min-h-dvh gap-7 bg-paper px-6" : "gap-5 py-14", className]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-start gap-3" aria-hidden="true">
        {CUBES.map((c, i) => (
          <span
            key={c.glyph}
            className={`ld-cube ${variant === "page" ? "ld-cube-lg" : ""}`}
            style={{ "--ld-i": i, "--press-edge": toneEdge[c.tone] } as React.CSSProperties}
          >
            <span lang="ja" className={`ld-face font-jp font-bold ${toneClass[c.tone]}`}>
              {c.glyph}
            </span>
          </span>
        ))}
      </div>
      <p className={`m-0 font-bold text-ink ${variant === "page" ? "text-[20px]" : "text-[18px]"}`}>Đang tải…</p>
      <div className="ld-bar" aria-hidden="true">
        <span className="ld-brush" />
      </div>
      <p key={tip} aria-hidden="true" className="ld-tip m-0 min-h-7 text-[14px] leading-7 text-ink-2">
        <span lang="ja" className="font-jp mr-1.5 text-[18px] font-bold text-ink">
          {t.ja}
        </span>
        {t.hv} · {t.vi}
      </p>
    </div>
  );
}
