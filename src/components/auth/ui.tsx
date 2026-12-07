"use client";

import { Button } from "@/ui/Button";
import Link from "next/link";
import { AUTH_BACKDROP } from "@/components/media/japan-scenes";
import { AuthBackdrop } from "@/components/media/auth-backdrop";
import { Logo } from "@/ui/Logo";
import { Notice as UiNotice } from "@/ui/Notice";
import { PageHeader } from "@/ui/PageHeader";
import { fieldInputClass } from "@/ui/TextField";

/** Kiểu ô nhập dùng chung (còn dùng ở form hồ sơ). */
export const inputClass = fieldInputClass;

/**
 * Khung các màn đăng nhập/đăng ký: nền cảnh Nhật Bản phủ kín viewport (AuthBackdrop, fixed).
 * Máy tính (≥1024px): chia đôi; nửa trái chừa trống để thấy tranh/clip (câu Nhật lớn + chú thích),
 * nửa phải là cột form trên nền giấy cao hết màn. Điện thoại: dải tranh phía trên (~33svh), form là
 * tờ giấy bo góc trên nằm dưới. Hàng vào trang trượt nhẹ (auth-rise), tắt khi reduced-motion.
 * `mark`: cụm trong `title` được bôi vàng; `lead`: dòng mô tả ngắn dưới tiêu đề.
 */
export function AuthShell({
  title,
  mark,
  lead,
  children,
}: {
  title: string;
  mark?: string;
  lead?: string;
  children: React.ReactNode;
}) {
  return (
    <main id="noi-dung" tabIndex={-1} className="auth-page relative min-h-dvh overflow-x-clip">
      <AuthBackdrop scenes={AUTH_BACKDROP} />
      <div className="auth-scrim" aria-hidden="true" />
      <Link
        href="/gioi-thieu"
        className="absolute top-3 left-3 z-10 inline-flex min-h-11 items-center rounded-full bg-paper py-1 pr-4 pl-1.5 shadow-sm lg:fixed lg:top-8 lg:left-8"
      >
        <Logo />
      </Link>
      <p className="auth-tagline" lang="ja">
        <span className="font-jp">一日ひとつ、日本語。</span>
        <span lang="vi">Mỗi ngày một chút tiếng Nhật.</span>
      </p>
      <div className="relative z-[1] flex min-h-dvh flex-col pt-[33svh] lg:items-end lg:pt-0">
        <div className="auth-card flex w-full flex-1 flex-col rounded-t-[28px] px-5 pt-8 pb-8 min-[480px]:px-10 lg:w-[min(560px,46vw)] lg:flex-none lg:min-h-dvh lg:justify-center lg:rounded-none lg:px-14 lg:py-16">
          <div className="mx-auto w-full max-w-[420px]">
            <div className="auth-in auth-in-move" style={{ "--i": 0 } as React.CSSProperties}>
              <PageHeader title={title} mark={mark} meta={lead} />
            </div>
            <div className="auth-in mt-6" style={{ "--i": 1 } as React.CSSProperties}>
              {children}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

/** Liên kết chữ trong form (vùng bấm 44px). `strong`: đậm, dùng cho lối chuyển Đăng nhập/Đăng ký. */
export function AuthLink({ href, strong, children }: { href: string; strong?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center px-1 text-[14px] underline underline-offset-4 ${
        strong ? "text-base font-bold text-ink" : "font-medium text-ink-2 hover:text-ink"
      }`}
    >
      {children}
    </Link>
  );
}

/** Liên kết nhỏ ở chân màn đăng nhập/đăng ký: giới thiệu, nguồn dữ liệu, quyền riêng tư và điều khoản. */
export function SourceLink() {
  return (
    <p className="mt-2 flex flex-wrap justify-center gap-x-3">
      <AuthLink href="/gioi-thieu">Tìm hiểu NiStudy</AuthLink>
      <AuthLink href="/nguon-du-lieu">Nguồn dữ liệu</AuthLink>
      <AuthLink href="/chinh-sach-rieng-tu">Chính sách quyền riêng tư</AuthLink>
      <AuthLink href="/dieu-khoan">Điều khoản</AuthLink>
    </p>
  );
}

/** Tương thích với các form chưa làm lại (hồ sơ): ánh xạ sang Notice mới. */
export function Notice({ kind, children }: { kind: "error" | "info"; children: React.ReactNode }) {
  return (
    <UiNotice tone={kind === "error" ? "error" : "info"} className="mt-4">
      {children}
    </UiNotice>
  );
}

/** Tương thích với các form chưa làm lại (hồ sơ): nút gửi lớn, primary. */
export function SubmitButton({
  pending,
  children,
  variant = "primary",
}: {
  pending: boolean;
  children: React.ReactNode;
  variant?: "primary" | "secondary";
}) {
  return (
    <Button type="submit" size="lg" variant={variant} loading={pending} className="mt-6 w-full">
      {children}
    </Button>
  );
}
