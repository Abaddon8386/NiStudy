/** Hình dùng chung giữa tranh Phú Sĩ ở màn auth và các cảnh ở màn học (viewBox gốc 1600×900). */

export const FUJI =
  "M-30 652 C 170 610 330 540 450 460 C 520 412 562 360 590 318 L 604 304 L 618 310 L 632 302 L 648 314 C 676 356 720 410 790 458 C 910 540 1070 610 1270 652 Z";
export const SNOW =
  "M590 318 L604 304 L618 310 L632 302 L648 314 C 664 338 684 364 706 390 Q 694 386 684 396 Q 676 382 664 392 Q 654 410 642 398 Q 630 384 620 404 Q 608 420 598 400 Q 588 386 576 398 Q 566 406 556 396 Q 548 392 536 398 C 556 376 574 346 590 318 Z";

/** Số giả ngẫu nhiên có hạt giống: vẽ y hệt ở máy chủ và trình duyệt. */
export function rng(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function Torii({ x, base, h }: { x: number; base: number; h: number }) {
  const w = h * 0.86;
  const left = x - w / 2;
  return (
    <g>
      {/* cột */}
      <rect x={left + w * 0.16} y={base - h * 0.86} width={h * 0.07} height={h * 0.86} fill="#c7352a" />
      <rect x={left + w * 0.84 - h * 0.07} y={base - h * 0.86} width={h * 0.07} height={h * 0.86} fill="#c7352a" />
      {/* bóng tối mặt khuất của cột */}
      <rect x={left + w * 0.16 + h * 0.045} y={base - h * 0.86} width={h * 0.025} height={h * 0.86} fill="#8f2219" />
      <rect x={left + w * 0.84 - h * 0.025} y={base - h * 0.86} width={h * 0.025} height={h * 0.86} fill="#8f2219" />
      {/* xà dưới (nuki) */}
      <rect x={left + w * 0.08} y={base - h * 0.7} width={w * 0.84} height={h * 0.055} fill="#d13b2e" />
      {/* biển giữa */}
      <rect x={x - h * 0.05} y={base - h * 0.86} width={h * 0.1} height={h * 0.16} fill="#1f201d" />
      {/* xà trên (kasagi) cong, mái đen */}
      <path
        d={`M${left - w * 0.06} ${base - h * 0.9} Q ${x} ${base - h * 0.84} ${left + w * 1.06} ${base - h * 0.9} L ${left + w * 1.02} ${base - h * 0.84} Q ${x} ${base - h * 0.79} ${left - w * 0.02} ${base - h * 0.84} Z`}
        fill="#d13b2e"
      />
      <path
        d={`M${left - w * 0.1} ${base - h * 0.96} Q ${x} ${base - h * 0.88} ${left + w * 1.1} ${base - h * 0.96} L ${left + w * 1.06} ${base - h * 0.9} Q ${x} ${base - h * 0.845} ${left - w * 0.06} ${base - h * 0.9} Z`}
        fill="#1f201d"
      />
    </g>
  );
}
