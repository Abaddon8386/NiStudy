/** Vòng phần trăm nhỏ. Số % hiện trong vòng (cho mắt) và có bản `sr-only` kèm "đã học" (cho trình đọc màn hình). */
export function ProgressRing({ pct, complete = false, size = 64 }: { pct: number; complete?: boolean; size?: number }) {
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const shown = Math.max(0, Math.min(100, pct));
  return (
    <>
      <svg aria-hidden="true" width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" data-testid="lesson-ring">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--hair)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={complete ? "var(--good)" : "var(--teal)"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - shown / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize="14" fontWeight="700" fill="currentColor" className="tabular-nums">
          {shown}%
        </text>
      </svg>
      <span className="sr-only">{shown}% đã học</span>
    </>
  );
}
