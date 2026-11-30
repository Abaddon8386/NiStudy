import type { ButtonHTMLAttributes } from "react";

/**
 * Nút bật/tắt dạng chip: trạng thái nhìn thấy được (nền ink + dấu tích khi bật, viền + vòng rỗng khi tắt)
 * và `aria-pressed` cho trình đọc màn hình. Tên nút giữ nguyên ("Furigana"), không thêm "Bật/Tắt" vào nhãn.
 */
export function ToggleChip({
  label,
  pressed,
  onToggle,
  className,
  ...rest
}: {
  label: string;
  pressed: boolean;
  onToggle: () => void;
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "children" | "aria-pressed" | "type">) {
  return (
    <button
      {...rest}
      type="button"
      aria-pressed={pressed}
      data-on={pressed ? "true" : "false"}
      onClick={onToggle}
      className={`press inline-flex min-h-11 select-none items-center gap-2 rounded-full border-2 border-ink py-1 pr-5 pl-3 text-base leading-[1.2] font-bold ${
        pressed ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-sand"
      } ${className ?? ""}`.trim()}
    >
      <span
        aria-hidden="true"
        className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${
          pressed ? "border-marker bg-marker text-ink" : "border-current"
        }`}
      >
        {pressed ? (
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" focusable="false">
            <path d="M3 8.5l3.2 3L13 4.5" />
          </svg>
        ) : null}
      </span>
      {label}
    </button>
  );
}
