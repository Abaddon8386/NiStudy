import type { ReactNode } from "react";
import { Hanabi } from "./Hanabi";

/**
 * Khối trời đêm của màn tổng kết: nền --night, giấy dày (.slab, bóng màu kỹ năng), núi Phú Sĩ đen ở đáy,
 * pháo hoa tuỳ chọn (`fireworks`). Nội dung đặt trong lớp `relative` phía trên tranh.
 */
export function NightSky({
  fireworks,
  shadow = "var(--teal)",
  className,
  children,
}: {
  fireworks: boolean;
  /** Màu bóng lệch của khối (màu kỹ năng). */
  shadow?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      style={{ ["--slab-shadow" as string]: shadow }}
      className={`slab relative overflow-hidden rounded-[32px] bg-night text-white ${className ?? ""}`.trim()}
    >
      {fireworks ? <Hanabi /> : <NightStars />}
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 400 60"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[56px] w-full lg:h-[72px]"
      >
        <path d="M0 60V44l60-10 50 8 70-30 26-8 26 8 64 30 48-8 56 10v16z" fill="#2a3668" />
        <path d="M180 12l26-8 26 8-10 6-8-4-8 5-8-5-8 4z" fill="#e8ecf6" />
        <path d="M0 60v-8c60-6 120 6 200 0s140-8 200 0v8z" fill="#0b0f26" />
      </svg>
      <div className="relative p-6 pb-16 lg:p-10 lg:pb-20">{children}</div>
    </section>
  );
}

/** Vài ngôi sao tĩnh khi không bắn pháo hoa. */
function NightStars() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 h-full w-full">
      {[
        [30, 24], [90, 120], [150, 40], [230, 20], [290, 90], [360, 40], [380, 150], [60, 190], [330, 200],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 1.6 : 1} fill="#ffffff" opacity={0.7} />
      ))}
    </svg>
  );
}
