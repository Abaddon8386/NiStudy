"use client";

import { useEffect, useId, type CSSProperties } from "react";
import { FUJI, SNOW, Torii } from "@/components/art/shapes";
import { prefersReducedMotion } from "@/ui/motion/env";
import type { DayPhase } from "./day-phase";
import { useLive } from "./use-live";
import "./sky.css";

/**
 * Bầu trời theo giờ (brief UI v3, mục A): Phú Sĩ, mây, mặt nước, torii nhỏ và đèn đá, cùng phong cách tranh
 * ở `src/components/art/`. viewBox 1200×420, neo góc phải dưới (`xMaxYMax slice`): máy tính thấy cả cảnh,
 * điện thoại thấy nửa phải (núi + torii); nửa trên bên trái để trống cho chữ.
 * Chuyển động (mây, chim, sao, mặt nước) chỉ chạy khi cảnh trong khung nhìn và tab đang hiện (`data-live`);
 * reduced-motion và `html.low-power` tĩnh hẳn (sky.css). Parallax ≤24px khi cuộn: chỉ `pointer: fine`, một rAF.
 * `rest`: hôm nay đã xong, đèn lồng sáng cả ban ngày. Luôn `aria-hidden`.
 */

interface Palette {
  sky: [string, string, string];
  far: string;
  fuji: [string, string];
  snow: string;
  near: string;
  water: [string, string];
  cloud: string;
  shimmer: string;
}

const PALETTE: Record<DayPhase, Palette> = {
  dawn: {
    sky: ["#fde7dc", "#f9c9c2", "#ffd9a8"],
    far: "#c9a2bd",
    fuji: ["#8a77ad", "#c29fc4"],
    snow: "#fff4ef",
    near: "#7d6496",
    water: ["#f0c2bb", "#9f7fa6"],
    cloud: "#fff1e8",
    shimmer: "#fff1b8",
  },
  day: {
    sky: ["#8fc9ee", "#c4e5f8", "#eef7fb"],
    far: "#9fc3d6",
    fuji: ["#4c6ea8", "#86a3cf"],
    snow: "#ffffff",
    near: "#3f6f73",
    water: ["#78bde0", "#2f6f99"],
    cloud: "#ffffff",
    shimmer: "#ffffff",
  },
  dusk: {
    sky: ["#f6b585", "#ee8c64", "#f8c47c"],
    far: "#b86a78",
    fuji: ["#5e4378", "#9a6290"],
    snow: "#ffd9c4",
    near: "#4b2f5a",
    water: ["#e08a64", "#6e3f63"],
    cloud: "#ffd0b0",
    shimmer: "#ffd84a",
  },
  night: {
    sky: ["#141a3a", "#2b3a67", "#4a4a80"],
    far: "#2c3466",
    fuji: ["#262b58", "#3c4278"],
    snow: "#c9d3ee",
    near: "#151a3c",
    water: ["#24305f", "#11163a"],
    cloud: "#5b6596",
    shimmer: "#fff1b8",
  },
};

/** Màu nền đặc dưới cảnh (vùng chữ ở góc trên trái): để trình kiểm tương phản và lúc SVG chưa vẽ vẫn đúng màu trời. */
export function skyBase(phase: DayPhase): string {
  return PALETTE[phase].sky[0];
}

// Vị trí cố định (không ngẫu nhiên) để máy chủ và trình duyệt vẽ y hệt.
const STARS: [number, number, number][] = [
  [620, 40, 1.6], [700, 96, 1.2], [760, 30, 2], [840, 70, 1.3], [905, 118, 1.1], [960, 46, 1.8], [1010, 140, 1.2],
  [1150, 150, 1.4], [1180, 36, 1.2], [560, 120, 1.1], [480, 60, 1.5], [400, 128, 1.2], [330, 44, 1.6], [250, 96, 1.1],
  [170, 30, 1.4], [90, 110, 1.2], [1060, 20, 1.3], [880, 18, 1.1],
];

function CloudPuff({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="0" rx="120" ry="24" />
      <ellipse cx="-50" cy="-12" rx="54" ry="26" />
      <ellipse cx="30" cy="-20" rx="62" ry="32" />
      <ellipse cx="88" cy="-6" rx="44" ry="20" />
    </g>
  );
}

function Bird({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <path d={`M${x - 10 * s} ${y} q ${5 * s} ${-6 * s} ${10 * s} 0 q ${5 * s} ${-6 * s} ${10 * s} 0`} />;
}

/** Đèn đá (tōrō): cửa sổ sáng khi đêm hoặc khi đã xong. */
function Toro({ x, base, lit, glowId }: { x: number; base: number; lit: boolean; glowId: string }) {
  return (
    <g>
      {lit ? <circle cx={x} cy={base - 44} r="46" fill={`url(#${glowId})`} className="sky-glow" /> : null}
      <rect x={x - 5} y={base - 26} width="10" height="26" fill="#3b3a44" />
      <rect x={x - 14} y={base - 6} width="28" height="6" rx="2" fill="#2e2d36" />
      <rect x={x - 12} y={base - 32} width="24" height="6" rx="2" fill="#2e2d36" />
      <rect x={x - 9} y={base - 52} width="18" height="20" fill="#3b3a44" />
      <rect x={x - 5} y={base - 48} width="10" height="12" fill={lit ? "#ffd27a" : "#1d1c24"} />
      <path d={`M${x - 20} ${base - 52} L${x} ${base - 66} L${x + 20} ${base - 52} Z`} fill="#2e2d36" />
      <circle cx={x} cy={base - 69} r="3.5" fill="#2e2d36" />
    </g>
  );
}

const drift = (s: number, d: number): CSSProperties => ({ animationDuration: `${s}s`, animationDelay: `${d}s` });

export function SkyScene({ phase, rest = false, className }: { phase: DayPhase; rest?: boolean; className?: string }) {
  const [ref, live] = useLive<HTMLDivElement>();
  const u = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = (n: string) => `sky${u}${n}`;
  const p = PALETTE[phase];
  const night = phase === "night";
  const lit = night || rest;

  // Parallax: một rAF, chỉ chuột (pointer: fine), không reduced-motion/low-power. Ghi --sky-p (0..1) lên khung.
  useEffect(() => {
    const el = ref.current;
    if (!el || !live) return;
    if (!matchMedia("(pointer: fine)").matches || prefersReducedMotion()) return;
    if (document.documentElement.classList.contains("low-power")) return;
    let raf = 0;
    const apply = () => {
      raf = 0;
      const h = el.offsetHeight || 1;
      const v = Math.max(0, Math.min(1, window.scrollY / h));
      el.style.setProperty("--sky-p", v.toFixed(3));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [live, ref]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-sky={phase}
      data-live={live ? "" : undefined}
      data-rest={rest ? "" : undefined}
      className={`sky ${className ?? ""}`.trim()}
    >
      <svg className="sky-svg" viewBox="0 0 1200 420" preserveAspectRatio="xMaxYMax slice" focusable="false">
        <defs>
          <linearGradient id={id("s")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={p.sky[0]} />
            <stop offset="0.6" stopColor={p.sky[1]} />
            <stop offset="0.92" stopColor={p.sky[2]} />
          </linearGradient>
          <linearGradient id={id("f")} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={p.fuji[0]} />
            <stop offset="1" stopColor={p.fuji[1]} />
          </linearGradient>
          <linearGradient id={id("w")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={p.water[0]} />
            <stop offset="1" stopColor={p.water[1]} />
          </linearGradient>
          <radialGradient id={id("g")}>
            <stop offset="0" stopColor={night ? "#e8ecff" : "#fff3c4"} stopOpacity="0.85" />
            <stop offset="0.4" stopColor={night ? "#c9d3ee" : "#ffe3a8"} stopOpacity="0.3" />
            <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id("l")}>
            <stop offset="0" stopColor="#ffd27a" stopOpacity="0.85" />
            <stop offset="0.45" stopColor="#ffb26b" stopOpacity="0.3" />
            <stop offset="1" stopColor="#ffb26b" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="1200" height="420" fill={`url(#${id("s")})`} />

        {/* Lớp xa nhất: mặt trời / trăng, sao (đêm) */}
        <g className="sky-par" style={{ "--d": "24px" } as CSSProperties}>
          {phase === "dawn" && (
            <>
              <circle cx="770" cy="250" r="190" fill={`url(#${id("g")})`} />
              <circle cx="770" cy="246" r="30" fill="#fff1b8" />
            </>
          )}
          {phase === "day" && (
            <>
              <circle cx="1110" cy="78" r="150" fill={`url(#${id("g")})`} />
              <circle cx="1110" cy="78" r="30" fill="#fff8d6" />
            </>
          )}
          {phase === "dusk" && (
            <>
              {/* Đáy mặt trời cao hơn sống núi xa (y≈320, lớp mờ 75%) để không lộ qua núi. */}
              <circle cx="1120" cy="272" r="220" fill={`url(#${id("g")})`} />
              <circle cx="1120" cy="268" r="44" fill="#ffd84a" />
            </>
          )}
          {night && (
            <>
              <g fill="#fff8e1">
                {STARS.map(([x, y, r], i) => (
                  <circle key={i} cx={x} cy={y} r={r} className="sky-star" style={{ animationDelay: `${-(i % 6) * 0.6}s` }} />
                ))}
              </g>
              <circle cx="1100" cy="82" r="120" fill={`url(#${id("g")})`} />
              <circle cx="1100" cy="82" r="28" fill="#fff6dc" />
              <circle cx="1112" cy="74" r="25" fill={p.sky[0]} opacity="0.92" />
            </>
          )}
        </g>

        {/* Mây xa */}
        <g fill={p.cloud} opacity={night ? 0.35 : 0.8}>
          <g className="sky-drift" style={drift(62, -18)}>
            <CloudPuff x={380} y={120} s={0.6} />
          </g>
          <g className="sky-drift" style={drift(48, -30)}>
            <CloudPuff x={980} y={150} s={0.45} />
          </g>
        </g>

        {/* Chim (bình minh, ban ngày) */}
        {(phase === "day" || phase === "dawn") && (
          <g className="sky-birds" fill="none" stroke={phase === "day" ? "#2b3a67" : "#6b4a78"} strokeWidth="2.4" strokeLinecap="round">
            <Bird x={0} y={120} />
            <Bird x={26} y={108} s={0.8} />
            <Bird x={46} y={128} s={0.7} />
          </g>
        )}

        {/* Dãy núi xa + Phú Sĩ */}
        <g className="sky-par" style={{ "--d": "14px" } as CSSProperties}>
          <path d="M560 352 L640 318 L720 336 L800 304 L870 330 L1200 320 L1200 362 L560 362Z" fill={p.far} opacity="0.75" />
          <g transform="translate(651 59) scale(.45)">
            <path d={FUJI} fill={`url(#${id("f")})`} />
            <path d={SNOW} fill={p.snow} />
          </g>
        </g>

        {/* Mây gần trôi ngang chân núi */}
        <g fill={p.cloud} opacity={night ? 0.3 : 0.75}>
          <g className="sky-drift" style={drift(70, -8)}>
            <CloudPuff x={760} y={300} s={0.5} />
          </g>
          <g className="sky-drift" style={drift(54, -40)}>
            <CloudPuff x={1110} y={318} s={0.42} />
          </g>
        </g>

        {/* Mặt nước + bóng núi + vệt sáng */}
        <rect y="352" width="1200" height="68" fill={`url(#${id("w")})`} />
        <g transform="translate(651 645) scale(.45 -.45)" opacity="0.22">
          <path d={FUJI} fill={p.fuji[0]} />
        </g>
        <g className="sky-shimmer" fill={p.shimmer}>
          <rect x="860" y="368" width="120" height="3" rx="1.5" opacity=".6" />
          <rect x="830" y="386" width="170" height="3" rx="1.5" opacity=".45" />
          <rect x="890" y="404" width="80" height="3" rx="1.5" opacity=".5" />
        </g>

        {/* Bờ gần: torii trên nước, đèn đá */}
        <path d="M640 372 Q 700 352 780 358 Q 840 362 880 380 L 880 420 L 640 420Z" fill={p.near} />
        <g transform="translate(0 0)">
          <Torii x={1080} base={392} h={62} />
        </g>
        <Toro x={748} base={364} lit={lit} glowId={id("l")} />
      </svg>
    </div>
  );
}

/** Dải trời nhỏ trên logo ở thanh bên: cùng pha, tĩnh. */
export function SkyStrip({ phase, className }: { phase: DayPhase; className?: string }) {
  const u = useId().replace(/[^a-zA-Z0-9]/g, "");
  const gid = `skystrip${u}`;
  const p = PALETTE[phase];
  const night = phase === "night";
  return (
    <div aria-hidden="true" data-sky={phase} className={`sky-strip overflow-hidden ${className ?? ""}`.trim()}>
      <svg viewBox="0 0 200 56" preserveAspectRatio="xMidYMax slice" focusable="false" className="block h-full w-full">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={p.sky[0]} />
            <stop offset="1" stopColor={p.sky[2]} />
          </linearGradient>
        </defs>
        <rect width="200" height="56" fill={`url(#${gid})`} />
        {night ? (
          <>
            <g fill="#fff8e1">
              <circle cx="30" cy="14" r="1.1" />
              <circle cx="62" cy="8" r="1.3" />
              <circle cx="96" cy="18" r="1" />
              <circle cx="128" cy="10" r="1.2" />
            </g>
            <circle cx="170" cy="16" r="7" fill="#fff6dc" />
            <circle cx="173" cy="14" r="6.2" fill={p.sky[0]} />
          </>
        ) : (
          <circle cx={phase === "dusk" ? 168 : phase === "dawn" ? 60 : 170} cy={phase === "day" ? 14 : 34} r={phase === "dusk" ? 9 : 7} fill={phase === "dusk" ? "#ffd84a" : "#fff1b8"} />
        )}
        <path d="M60 46 L92 24 L96 21 L100 23 L104 21 L108 24 L140 46Z" fill={p.fuji[0]} />
        <path d="M92 24 L96 21 L100 23 L104 21 L108 24 L112 28 L104 27 L100 30 L96 27 L88 28Z" fill={p.snow} />
        <rect y="46" width="200" height="10" fill={p.water[1]} />
      </svg>
    </div>
  );
}
