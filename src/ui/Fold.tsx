import type { ReactNode } from "react";

/**
 * Mục gập/mở dùng <details> gốc (bàn phím, trình đọc màn hình sẵn có). Tiêu đề là h2 nằm trong summary,
 * kẻ ink 2px phía trên như SectionTitle. Vùng bấm ≥44px.
 */
export function Fold({
  id,
  title,
  hint,
  defaultOpen = false,
  children,
}: {
  id?: string;
  title: string;
  /** Chữ phụ cạnh tiêu đề (ví dụ số mục), ≥14px. */
  hint?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={defaultOpen} className="group border-t-2 border-ink">
      <summary className="press flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 [&::-webkit-details-marker]:hidden">
        <h2 id={id} className="text-[20px] leading-[1.25] font-bold">
          {title}
          {hint ? <span className="ml-2 text-[14px] font-medium text-ink-2">{hint}</span> : null}
        </h2>
        <span
          aria-hidden="true"
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-sand text-ink transition-transform duration-[120ms] group-open:rotate-180"
        >
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" focusable="false">
            <path d="M3.5 6l4.5 4.5L12.5 6" />
          </svg>
        </span>
      </summary>
      <div className="pb-2">{children}</div>
    </details>
  );
}
