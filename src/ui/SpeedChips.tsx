"use client";

export type SpeedValue = "slow" | "normal";

const OPTIONS: { value: SpeedValue; label: string }[] = [
  { value: "slow", label: "Chậm" },
  { value: "normal", label: "Thường" },
];

/** Chọn tốc độ đọc mẫu: hai nút liền nhau "Chậm | Thường", nút đang chọn nền ink. Không hiện số tốc độ. */
export function SpeedChips({
  value,
  onChange,
  label = "Tốc độ phát",
  className,
}: {
  value: SpeedValue;
  onChange: (v: SpeedValue) => void;
  label?: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`inline-flex overflow-hidden rounded-full border-2 border-ink ${className ?? ""}`.trim()}>
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`press min-h-11 px-5 text-base font-bold ${value === o.value ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-hair"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
