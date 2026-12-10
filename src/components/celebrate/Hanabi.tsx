"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { motionEnabled } from "@/ui/motion/env";
import { burstRays } from "./geometry";
import "./celebrate.css";

/** Thời gian toàn bộ hiệu ứng (ms); sau đó về trạng thái nghỉ tĩnh. */
export const HANABI_MS = 1700;

const BURSTS = [
  // Dồn về góc trên bên phải: chữ và số của màn tổng kết nằm bên trái, pháo hoa không đè lên chữ.
  { cx: 336, cy: 66, r: 52, color: "var(--marker)", delay: 0 },
  { cx: 392, cy: 34, r: 28, color: "var(--sakura)", delay: 320 },
  { cx: 382, cy: 150, r: 34, color: "#ffffff", delay: 620 },
] as const;

const STARS = [
  [24, 20], [58, 140], [140, 24], [176, 70], [250, 22], [276, 150], [350, 120], [380, 30], [196, 196], [120, 188], [330, 206], [16, 210],
] as const;

// x (%), độ trễ (ms), độ dạt ngang (px), góc quay cuối (độ), cỡ.
const PETALS = [
  [6, 0, 30, 220, 1], [18, 240, -20, -180, 0.8], [31, 90, 26, 260, 1.1], [45, 380, -28, 200, 0.9],
  [58, 160, 22, -240, 1], [70, 460, -18, 210, 0.8], [83, 60, 24, -200, 1.1], [94, 300, -24, 240, 0.9],
] as const;

/**
 * Pháo hoa hanabi + cánh anh đào rơi trên trời đêm (trang trí, aria-hidden). Lấp đầy khung cha (cha cần
 * `relative` và nền tối). Chạy một lần ~1,7 giây sau khi hiện, có nút "Bỏ qua hiệu ứng"; xong thì đứng yên
 * ở trạng thái nghỉ (pháo hoa mờ). Reduced-motion, low-power hay không JS: chỉ có trạng thái nghỉ, không nút.
 * Không bắt sự kiện chuột (pointer-events:none), không chặn nút nào của trang.
 */
export function Hanabi({ className }: { className?: string }) {
  const [playing, setPlaying] = useState(false);
  const skipRef = useRef<HTMLButtonElement>(null);

  /** Về trạng thái nghỉ; nút bỏ qua biến mất nên nếu nó đang giữ focus thì trả focus về vùng nội dung chính. */
  const stop = useCallback(() => {
    const hadFocus = skipRef.current !== null && document.activeElement === skipRef.current;
    setPlaying(false);
    if (hadFocus) document.getElementById("noi-dung")?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!motionEnabled() || document.documentElement.classList.contains("low-power")) return;
    // Bật hiệu ứng sau khi mount (SSR/không JS giữ trạng thái nghỉ).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlaying(true);
    const t = setTimeout(stop, HANABI_MS);
    return () => clearTimeout(t);
  }, [stop]);

  return (
    <>
      <div aria-hidden="true" data-state={playing ? "play" : "rest"} className={`hanabi ${className ?? ""}`.trim()}>
        <svg viewBox="0 0 400 240" preserveAspectRatio="xMaxYMin slice" width="100%" height="100%" focusable="false">
          <g className="hanabi-stars">
            {STARS.map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 1.6 : 1} />
            ))}
          </g>
          {BURSTS.map((b, i) => (
            <g
              key={i}
              className="hanabi-burst"
              style={{ "--d": `${b.delay}ms`, color: b.color, transformOrigin: `${b.cx}px ${b.cy}px` } as CSSProperties}
            >
              {burstRays(b.cx, b.cy, 14, b.r * 0.22, b.r).map((r, j) => (
                <line key={j} x1={r.x1} y1={r.y1} x2={r.x2} y2={r.y2} pathLength={1} />
              ))}
              {burstRays(b.cx, b.cy, 14, 0, b.r * 1.08).map((r, j) => (
                <circle key={`t${j}`} cx={r.x2} cy={r.y2} r={1.8} className="hanabi-spark" />
              ))}
            </g>
          ))}
        </svg>
        {playing ? (
          <div className="hanabi-petals">
            {PETALS.map(([x, delay, drift, spin, size], i) => (
              <span
                key={i}
                className="hanabi-petal"
                style={{ left: `${x}%`, "--d": `${delay}ms`, "--dx": `${drift}px`, "--rot": `${spin}deg`, "--s": size } as CSSProperties}
              />
            ))}
          </div>
        ) : null}
      </div>
      {playing ? (
        <button ref={skipRef} type="button" onClick={stop} className="hanabi-skip">
          Bỏ qua hiệu ứng
        </button>
      ) : null}
    </>
  );
}
