"use client";

import { useEffect, useRef } from "react";
import { reportError } from "@/lib/observability/report-error";
import { Button } from "@/ui/Button";
import { Logo } from "@/ui/Logo";
import { PageHeader } from "@/ui/PageHeader";
import { Seal } from "@/ui/Seal";

/**
 * Nội dung chung của error boundary. Không hiển thị message/stack; chỉ mã lỗi (digest) nếu có.
 * `standalone`: nhóm không có khung <main> (trang công khai) thì tự bọc.
 */
export function ErrorView({
  error,
  reset,
  keepNote,
  standalone,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  /** Ghi chú dữ liệu ôn chưa gửi vẫn nằm trên máy (chỉ nhóm app). */
  keepNote?: boolean;
  standalone?: boolean;
}) {
  const headingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    reportError(error);
  }, [error]);

  useEffect(() => {
    const h1 = headingRef.current?.querySelector("h1");
    h1?.setAttribute("tabindex", "-1");
    // Focus bằng mã chỉ để trình đọc màn hình đọc tiêu đề; tiêu đề không bấm được nên không cần vòng focus.
    h1?.classList.add("outline-none");
    h1?.focus();
  }, []);

  const body = (
    <div
      role="alert"
      className={`mx-auto flex w-full max-w-xl flex-col justify-center gap-4 px-5 py-10 ${standalone ? "min-h-dvh" : "min-h-[60dvh]"}`}
    >
      {standalone ? (
        <div className="mb-4 flex items-center justify-between gap-4">
          <Logo />
          <Seal char="困" size={56} rotate={-8} stamp />
        </div>
      ) : (
        <Seal char="困" size={48} rotate={-8} stamp />
      )}
      <div ref={headingRef}>
        <PageHeader title="Đã có lỗi" mark="lỗi" meta="Có gì đó trục trặc khi hiển thị trang này. Bạn thử lại nhé." />
      </div>
      {keepNote && (
        <p className="text-base text-ink-2">Các lượt ôn chưa gửi vẫn được giữ trên máy và sẽ gửi khi mọi thứ ổn lại.</p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button onClick={reset}>Thử lại</Button>
        <Button href="/" variant="secondary">
          Về trang chính
        </Button>
      </div>
      {error.digest && <p className="text-[14px] text-ink-2">Mã lỗi: {error.digest}</p>}
    </div>
  );

  return standalone ? (
    <main id="noi-dung" tabIndex={-1}>
      {body}
    </main>
  ) : (
    body
  );
}
