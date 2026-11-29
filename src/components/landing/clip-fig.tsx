"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";
import { isLowPower } from "@/ui/motion/env";
import { useInView } from "@/ui/motion/use-in-view";
import { clamp01, useScrollScene } from "./scroll";

const wide = () => matchMedia("(min-width: 1024px)").matches && !isLowPower();

/**
 * Ảnh/clip kèm chú thích: khi vào khung nhìn, khung ảnh mở ra bằng clip-path (quét từ trên xuống),
 * chú thích hiện sau. Từ 1024px (trừ máy yếu), ảnh bên trong trôi nhẹ ngược chiều cuộn (parallax,
 * `--py` từ -1 đến 1). Chỉ clip-path và transform. Reduced-motion, không JS: ảnh hiện đủ, đứng yên.
 */
export function ClipFig({
  caption,
  className,
  style,
  children,
}: {
  caption: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const box = useRef<HTMLDivElement | null>(null);
  useScrollScene(
    box,
    (el) => {
      const r = el.getBoundingClientRect();
      const mid = r.top + r.height / 2 - innerHeight / 2;
      el.style.setProperty("--py", (clamp01((mid / (innerHeight / 2 + r.height / 2) + 1) / 2) * 2 - 1).toFixed(3));
    },
    wide,
  );
  return (
    <div ref={ref} className={["lp-fig lp-clip", className, inView ? "is-in" : ""].filter(Boolean).join(" ")} style={style}>
      <figure>
        <div ref={box} className="lp-clip-box">
          {children}
        </div>
        <figcaption>{caption}</figcaption>
      </figure>
    </div>
  );
}
