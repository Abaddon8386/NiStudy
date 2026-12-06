"use client";

import { useEffect, useRef } from "react";
import { reportError } from "@/lib/observability/report-error";

// global-error thay root layout: không dùng Tailwind/font nạp động, chỉ style inline.
const btn = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: 44,
  padding: "0 24px",
  borderRadius: 999,
  fontSize: 16,
  fontWeight: 700,
  fontFamily: "inherit",
  textDecoration: "none",
  cursor: "pointer",
  border: "2px solid #1f201d",
} as const;

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const h1 = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    reportError(error);
    h1.current?.focus();
  }, [error]);

  return (
    <html lang="vi">
      <body
        style={{
          margin: 0,
          background: "#f3f1ec",
          color: "#1f201d",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          fontSize: 16,
          lineHeight: 1.5,
        }}
      >
        <main role="alert" style={{ maxWidth: 560, margin: "0 auto", padding: "40px 20px" }}>
          <h1 ref={h1} tabIndex={-1} style={{ fontSize: 32, lineHeight: 1.15, fontWeight: 800, margin: "0 0 8px", outline: "none" }}>
            Đã có lỗi
          </h1>
          <p style={{ margin: "0 0 24px", color: "#636361" }}>Ứng dụng gặp sự cố không mong muốn. Bạn thử lại nhé.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <button type="button" onClick={reset} style={{ ...btn, background: "#1f201d", color: "#fff" }}>
              Thử lại
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- global-error: tải lại cứng để thoát trạng thái hỏng */}
            <a href="/" style={{ ...btn, background: "#fff", color: "#1f201d" }}>
              Về trang chính
            </a>
          </div>
          {error.digest && <p style={{ marginTop: 24, fontSize: 14, color: "#636361" }}>Mã lỗi: {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
