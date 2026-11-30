import type { ReactNode } from "react";

/** Vùng có nhãn trên mặt sau thẻ ôn: nhãn 14px đậm, nội dung bên dưới trên nền sand. */
export function Zone({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <section className={`w-full rounded-2xl bg-sand p-4 text-left ${className ?? ""}`.trim()}>
      <p className="mb-1 text-[14px] font-bold text-ink-2">{label}</p>
      {children}
    </section>
  );
}
