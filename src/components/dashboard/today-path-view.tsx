"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { useLive } from "@/components/sky/use-live";
import { toneClass } from "@/ui/skills";
import type { Station } from "./today-path";

/** Viền trạm chưa làm: màu kỹ năng (vàng thì dùng mực để còn thấy trên nền giấy). */
const RING: Record<string, string> = {
  teal: "var(--teal)",
  marker: "var(--ink)",
  seal: "var(--seal)",
  ink: "var(--ink)",
  indigo: "var(--indigo)",
  umber: "var(--umber)",
  sky: "var(--sky)",
  plum: "var(--plum)",
};

function Check() {
  return (
    <span aria-hidden="true" className="path-check">
      <svg viewBox="0 0 16 16" width="14" height="14" focusable="false">
        <path d="M3.5 8.5 L6.5 11.5 L12.5 4.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/** Vòng tiến độ quanh nút tròn (trạm thẻ mới). */
function ProgressRing({ pct }: { pct: number }) {
  const c = 2 * Math.PI * 38;
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 84 84" className="path-ring">
      <circle cx="42" cy="42" r="38" fill="none" stroke="var(--hair)" strokeWidth="5" />
      <circle
        cx="42"
        cy="42"
        r="38"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={c.toFixed(1)}
        strokeDashoffset={(c * (1 - Math.min(100, Math.max(0, pct)) / 100)).toFixed(1)}
        transform="rotate(-90 42 42)"
      />
    </svg>
  );
}

/**
 * "Đường đi hôm nay": các trạm nối bằng đường nét đứt — ngang từ 1024px, zíc zắc dọc ở điện thoại.
 * Mọi trạm là liên kết (không khóa). Trạm kế nhấp nhô nhẹ khi trong khung nhìn (CSS, tắt khi reduced-motion).
 */
export function TodayPath({ stations }: { stations: Station[] }) {
  const [ref, live] = useLive<HTMLOListElement>();
  return (
    <ol ref={ref} data-live={live ? "" : undefined} className="path list-none p-0" style={{ "--n": stations.length } as CSSProperties}>
      {stations.map((s, i) => (
        <li key={s.key} className="path-stop" data-side={i % 2 ? "r" : "l"} data-status={s.status}>
          <Link href={s.href} className="path-link">
            <span className="path-node" style={{ "--tone": RING[s.tone] } as CSSProperties}>
              {s.progress !== undefined && s.status !== "done" ? <ProgressRing pct={s.progress} /> : null}
              <span
                aria-hidden="true"
                lang="ja"
                className={`path-dot font-kanji ${s.status === "todo" ? "bg-washi text-ink" : toneClass[s.tone]}`}
              >
                {s.glyph}
              </span>
              {s.status === "done" ? <Check /> : null}
            </span>
            <span className="path-text">
              <span className="block text-base leading-[1.25] font-bold">{s.label}</span>
              <span className="block text-[14px] leading-[1.3] text-ink-2">{s.sub}</span>
              {s.srState ? <span className="sr-only">{s.srState}</span> : null}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
