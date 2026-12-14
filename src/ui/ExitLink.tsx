import Link from "next/link";

/**
 * Nút thoát chung của các màn toàn khung (ôn tập, trắc nghiệm, thi thử): "← Thoát", vùng bấm ≥44px.
 * `compact`: dưới 640px chỉ hiện mũi tên (tên truy cập vẫn "Thoát") để thanh tiến độ trong header đủ rộng.
 */
export function ExitLink({ href = "/", className = "", compact = false }: { href?: string; className?: string; compact?: boolean }) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full px-2 text-base font-medium ${className}`}
    >
      <span aria-hidden="true">←</span>
      <span className={compact ? "max-sm:sr-only" : undefined}>Thoát</span>
    </Link>
  );
}
