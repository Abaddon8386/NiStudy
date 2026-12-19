"use client";

import { useEffect, useRef, useState } from "react";
import type { SkillId } from "@/ui/skills";
import { Blackboard, FujiDawn, GrammarDesk, NightStreet, Platform, RamenCounter, ShrineEma, TatamiTalk } from "./scenes";
import "./art.css";

/** Cảnh theo kỹ năng: mỗi kỹ năng một nơi dùng tiếng Nhật (xem `scenes.tsx`). */
const SCENES: Record<SkillId, () => React.JSX.Element> = {
  "on-tap": FujiDawn,
  "ngu-phap": GrammarDesk,
  doc: NightStreet,
  nghe: Platform,
  noi: RamenCounter,
  kaiwa: TatamiTalk,
  kana: Blackboard,
  "trac-nghiem": ShrineEma,
  "luyen-tu": ShrineEma,
  "da-luu": Blackboard,
  "thong-ke": ShrineEma,
  "lo-trinh": FujiDawn,
};

/**
 * Tranh trang trí vẽ bằng SVG, cùng phong cách tranh Phú Sĩ ở màn đăng nhập. Lấp đầy khung cha
 * (cha đặt kích thước, bo góc và lớp mờ dần `art-fade-*`). Chuyển động nhẹ chỉ chạy khi tranh đang trong
 * khung nhìn (`data-live`); tàu chỉ lướt vào một lần (`data-played`). Reduced-motion và `html.low-power`
 * tắt hẳn (xem art.css). Luôn `aria-hidden`: chỉ là hình trang trí.
 */
/** `narrow`: chỉ là cờ cho CSS của nơi dùng (vd. hero trang chính thu hẹp tranh khi chữ dài). */
/** `phase`: pha trong ngày (tùy chọn). `night` làm tối tranh, hiện sao và ẩn chim (xem art.css); bỏ trống = tranh gốc. */
export type ArtPhase = "dawn" | "day" | "dusk" | "night";

export function Art({ scene, className, narrow = false, phase }: { scene: SkillId; className?: string; narrow?: boolean; phase?: ArtPhase }) {
  const ref = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [played, setPlayed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => {
        setLive(e.isIntersecting);
        if (e.isIntersecting) setPlayed(true);
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const Scene = SCENES[scene];
  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-art={scene}
      data-live={live ? "" : undefined}
      data-played={played ? "" : undefined}
      data-narrow={narrow ? "" : undefined}
      data-phase={phase}
      className={`art ${className ?? ""}`.trim()}
    >
      <Scene />
    </div>
  );
}
