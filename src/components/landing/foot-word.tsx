"use client";

import type { CSSProperties } from "react";
import { useInView } from "@/ui/motion/use-in-view";

/** Chữ khổng lồ ở chân trang: từng chữ trồi lên từ sau mặt nạ khi cuộn tới. Trang trí (aria-hidden). */
export function FootWord({ text }: { text: string }) {
  const [ref, inView] = useInView<HTMLParagraphElement>({ threshold: 0.3, rootMargin: "0px" });
  return (
    <p ref={ref} className={`lp-foot-word${inView ? " is-in" : ""}`} aria-hidden="true" lang="ja">
      {Array.from(text).map((c, i) => (
        <span key={i} className="lp-foot-mask">
          <span className="lp-foot-char" style={{ "--i": i } as CSSProperties}>
            {c}
          </span>
        </span>
      ))}
    </p>
  );
}
