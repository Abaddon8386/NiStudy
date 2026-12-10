import { useId, type CSSProperties, type ReactNode } from "react";
import { A } from "./palette";
import { rng } from "./shapes";

/** Mã định danh gradient riêng cho từng bản vẽ (nhiều tranh cùng trang không đụng id). */
export function useUid() {
  const u = useId().replace(/[^a-zA-Z0-9]/g, "");
  return { id: (n: string) => `a${u}${n}`, ref: (n: string) => `url(#a${u}${n})` };
}

export function Svg({ children }: { children: ReactNode }) {
  return (
    <svg className="art-svg" viewBox="0 0 800 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

type Stop = [number, string] | [number, string, number];

/** Gradient tuyến tính; `h` = ngang, mặc định dọc. */
export function Grad({ id, stops, h = false }: { id: string; stops: Stop[]; h?: boolean }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2={h ? 1 : 0} y2={h ? 0 : 1}>
      {stops.map(([o, c, op], i) => (
        <stop key={i} offset={o} stopColor={c} stopOpacity={op} />
      ))}
    </linearGradient>
  );
}

/** Quầng sáng tròn (mặt trời, đèn). */
export function Glow({ id, color = A.sun }: { id: string; color?: string }) {
  return (
    <radialGradient id={id}>
      <stop offset="0" stopColor={color} stopOpacity="0.9" />
      <stop offset="0.4" stopColor={color} stopOpacity="0.35" />
      <stop offset="1" stopColor={color} stopOpacity="0" />
    </radialGradient>
  );
}

export function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="0" rx="120" ry="26" />
      <ellipse cx="-50" cy="-14" rx="56" ry="28" />
      <ellipse cx="30" cy="-22" rx="64" ry="34" />
      <ellipse cx="90" cy="-8" rx="46" ry="22" />
    </g>
  );
}

/** Cánh hoa anh đào rơi: vị trí cố định (tĩnh vẫn đẹp), CSS dịch xuống khi tranh đang trong khung nhìn. */
export function Petals({ n, seed, box, fall = 120 }: { n: number; seed: number; box: [number, number, number, number]; fall?: number }) {
  const r = rng(seed);
  const [x0, y0, x1, y1] = box;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const x = Math.round(x0 + r() * (x1 - x0));
        const y = Math.round(y0 + r() * (y1 - y0));
        const s = 0.8 + r() * 0.7;
        const style = {
          "--dx": `${Math.round(18 + r() * 40)}px`,
          "--dy": `${fall}px`,
          animationDuration: `${(7 + r() * 6).toFixed(1)}s`,
          animationDelay: `${(-r() * 10).toFixed(1)}s`,
        } as CSSProperties;
        return (
          <g key={i} className="art-petal" style={style}>
            <ellipse
              cx={x}
              cy={y}
              rx={(5 * s).toFixed(1)}
              ry={(3.2 * s).toFixed(1)}
              fill={A.petal[i % 4]}
              transform={`rotate(${Math.round(r() * 180)} ${x} ${y})`}
            />
          </g>
        );
      })}
    </g>
  );
}

/** Cụm hoa anh đào: ba lớp đậm, vừa, nhạt như tranh Phú Sĩ. */
export function Blossoms({ cx, cy, rx, ry, seed, n = [8, 12, 10], k = 1 }: { cx: number; cy: number; rx: number; ry: number; seed: number; n?: [number, number, number]; k?: number }) {
  const r = rng(seed);
  const size: [number, number][] = [
    [13, 20],
    [10, 17],
    [6, 12],
  ];
  return (
    <g>
      {n.flatMap((count, li) =>
        Array.from({ length: count }, (_, i) => {
          const a = r() * Math.PI * 2;
          const d = Math.sqrt(r());
          const rad = (size[li][0] + r() * (size[li][1] - size[li][0])) * k;
          return (
            <circle
              key={`${li}-${i}`}
              cx={Math.round(cx + Math.cos(a) * rx * d)}
              cy={Math.round(cy + Math.sin(a) * ry * d + (li - 1) * 7)}
              r={rad.toFixed(1)}
              fill={A.blossom[li]}
            />
          );
        }),
      )}
    </g>
  );
}

/** Làn khói/hơi nước: ba nét lượn bay lên và mờ dần. */
export function Steam({ x, y, color = "#ffffff", w = 14, h = 34 }: { x: number; y: number; color?: string; w?: number; h?: number }) {
  return (
    <g fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" opacity="0.7">
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          className="art-steam"
          style={{ animationDelay: `${-i * 0.9}s` }}
          d={`M${x + i * w} ${y} q ${-w * 0.4} ${-h * 0.3} 0 ${-h * 0.5} t 0 ${-h * 0.5}`}
        />
      ))}
    </g>
  );
}

/** Sao lấp lánh: chỉ hiện khi tranh ở pha đêm (`data-phase="night"`), xem art.css. */
export function Stars({ n, seed, box }: { n: number; seed: number; box: [number, number, number, number] }) {
  const r = rng(seed);
  const [x0, y0, x1, y1] = box;
  return (
    <g className="art-night" fill="#fff8e0">
      {Array.from({ length: n }, (_, i) => (
        <circle
          key={i}
          className="art-twinkle"
          style={{ animationDelay: `${(-r() * 4).toFixed(1)}s` }}
          cx={Math.round(x0 + r() * (x1 - x0))}
          cy={Math.round(y0 + r() * (y1 - y0))}
          r={(0.8 + r() * 1.4).toFixed(1)}
        />
      ))}
    </g>
  );
}

/** Đàn chim nhỏ bay ngang (chỉ ban ngày; ẩn ở pha đêm). */
export function Birds({ x, y, n = 3, color = A.ink2 }: { x: number; y: number; n?: number; color?: string }) {
  return (
    <g className="art-day art-fly" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round">
      {Array.from({ length: n }, (_, i) => {
        const bx = x + i * 22 - (i % 2) * 8;
        const by = y + (i % 2) * 10 - i * 3;
        return <path key={i} d={`M${bx - 7} ${by - 3} q 4 -3 7 2 q 3 -5 7 -2`} />;
      })}
    </g>
  );
}

/** Đèn lồng đỏ treo (akachōchin), đung đưa nhẹ. */
export function Lantern({ x, y, s = 1, glow }: { x: number; y: number; s?: number; glow?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {glow ? <circle cx="0" cy="34" r="56" fill={glow} opacity=".6" /> : null}
      <g className="art-sway">
      <path d="M0 -40 V6" stroke={A.ink} strokeWidth="2" />
      <rect x="-10" y="6" width="20" height="6" fill={A.ink} />
      <ellipse cx="0" cy="34" rx="22" ry="26" fill={A.toriiLight} />
      <path d="M-17 22 H17 M-21 34 H21 M-17 46 H17" stroke={A.toriiDark} strokeWidth="2" />
      <ellipse cx="-8" cy="28" rx="5" ry="12" fill="#fff" opacity=".18" />
      <rect x="-10" y="58" width="20" height="6" fill={A.ink} />
      </g>
    </g>
  );
}
