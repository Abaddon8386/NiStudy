"use client";

import { useEffect, useState } from "react";
import { AUTH_MESSAGES } from "@/lib/auth/errors";
import { googleEnabled } from "@/lib/auth/google";
import { loadClient } from "@/lib/supabase/lazy";
import { Notice } from "@/ui/Notice";

/** Logo "G" nhiều màu theo hướng dẫn thương hiệu Google (giữ nguyên màu và tỉ lệ). */
function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * Nút "Tiếp tục với Google" + vạch "hoặc dùng email". Không render gì khi chưa bật cờ
 * NEXT_PUBLIC_AUTH_GOOGLE (provider chưa bật ở Supabase thì không để lộ nút hỏng).
 * Luồng: signInWithOAuth (PKCE) -> Google -> Supabase -> /auth/confirm?luong=google -> trang chính.
 * Không lưu hay ghi token; trình duyệt tự chuyển trang.
 */
export function GoogleSignIn({ enabled = googleEnabled() }: { enabled?: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  // Quay lại bằng nút Back (bfcache): bỏ trạng thái đang chờ.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setPending(false);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  if (!enabled) return null;

  async function onClick() {
    setError("");
    setPending(true);
    try {
      const { error: err } = await (await loadClient()).auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${location.origin}/auth/confirm?luong=google` },
      });
      if (err) {
        setError(AUTH_MESSAGES.generic);
        setPending(false);
      }
    } catch {
      setError(AUTH_MESSAGES.generic);
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        aria-busy={pending || undefined}
        className="press flex min-h-12 w-full items-center justify-center gap-3 rounded-full border-2 border-[#747775] bg-white px-6 text-base font-bold text-[#1f1f1f] hover:bg-sand disabled:cursor-default disabled:opacity-70"
      >
        <GoogleG />
        Tiếp tục với Google
      </button>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex items-center gap-3 text-[14px] text-ink-2" aria-hidden="true">
        <span className="h-px flex-1 bg-ring" />
        <span>hoặc dùng email</span>
        <span className="h-px flex-1 bg-ring" />
      </div>
    </div>
  );
}
