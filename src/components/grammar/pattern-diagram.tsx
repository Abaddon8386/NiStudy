"use client";

import { Fragment } from "react";
import { useInView } from "@/ui/motion/use-in-view";
import { displayPattern } from "./pattern-display";
import { diagramFriendly, patternRows } from "./pattern-parts";
import "./pattern-diagram.css";

/**
 * Sơ đồ mẫu câu trên khối màu: chỗ điền (A, B, V…) là ô vàng, phần tiếng Nhật là ô viền, nối bằng nét đứt
 * vẽ dần (400ms) khi vào khung nhìn. Trình đọc màn hình đọc mẫu dạng chữ (sr-only); sơ đồ aria-hidden.
 * Mẫu dài/bảng chia thể thì hiện dạng chữ như cũ.
 */
export function PatternDiagram({ pattern }: { pattern: string }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const text = displayPattern(pattern);
  const rows = patternRows(pattern);
  if (!diagramFriendly(rows)) {
    return (
      <p lang="ja" className="font-kanji inline-block self-start rounded-2xl bg-white/15 px-4 py-2 text-[24px] leading-[1.4] font-semibold [overflow-wrap:anywhere]">
        {text}
      </p>
    );
  }
  let k = 0;
  return (
    <div ref={ref} data-testid="pattern-diagram" className={`pattern-diagram self-start ${inView ? "is-in" : ""}`}>
      <p lang="ja" className="sr-only">
        {text}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-2">
        {rows.map((row, ri) => (
          <Fragment key={ri}>
            {ri > 0 ? <span className="text-[14px] font-bold opacity-90">hoặc</span> : null}
            <div className="flex flex-wrap items-center gap-y-2">
              {row.map((p, i) => {
                const n = k++;
                return (
                  <span key={i} className="inline-flex items-center">
                    {i > 0 ? <span className="pd-link" style={{ transitionDelay: `${Math.min(n, 8) * 50}ms` }} /> : null}
                    {p.kind === "join" ? (
                      <span className="px-1 text-[20px] font-bold">{p.text}</span>
                    ) : (
                      <span
                        lang={p.kind === "jp" ? "ja" : undefined}
                        className={
                          p.kind === "slot"
                            ? "rounded-xl border-2 border-ink bg-marker px-3 py-1 text-[18px] leading-[1.3] font-extrabold text-ink"
                            : "font-jp rounded-xl border-2 border-current px-3 py-1 text-[20px] leading-[1.3] font-semibold"
                        }
                      >
                        {p.text}
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
