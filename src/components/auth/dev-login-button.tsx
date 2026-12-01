"use client";

import { useState } from "react";
import { devLoginMessage } from "@/lib/auth/dev-login";
import { Notice } from "@/ui/Notice";

/**
 * Nút "Đăng nhập nhanh (dev)": chỉ có trong `next dev`. `process.env.NODE_ENV` được Next thay lúc build
 * nên bản production loại bỏ cả nút lẫn mã gọi API. Mật khẩu chỉ nằm ở máy chủ.
 */
function DevLoginInner() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function onClick() {
    setError("");
    setPending(true);
    try {
      const res = await fetch("/api/dev/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (res.ok) {
        // Tải lại đầy đủ để guard đọc cookie phiên mới.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/");
        return;
      }
      setError(devLoginMessage(res.status));
    } catch {
      setError(devLoginMessage(0));
    }
    setPending(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        aria-busy={pending || undefined}
        className="press flex min-h-11 w-full items-center justify-center rounded-full border-2 border-dashed border-ink-2 px-6 text-[14px] font-bold text-ink-2 hover:bg-sand disabled:cursor-default disabled:opacity-70"
      >
        Đăng nhập nhanh (dev)
      </button>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}

// So sánh trực tiếp để bundler thay NODE_ENV và loại bỏ DevLoginInner khỏi bản production.
export const DevLoginButton = process.env.NODE_ENV === "development" ? DevLoginInner : () => null;
