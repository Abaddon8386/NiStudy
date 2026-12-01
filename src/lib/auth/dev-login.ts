/** Đăng nhập nhanh chỉ cho `next dev`. Bản build production luôn tắt. */
export function devLoginEnabled(nodeEnv: string | undefined = process.env.NODE_ENV): boolean {
  return nodeEnv === "development";
}

export type DevLoginError = "chua-cau-hinh" | "dang-nhap-loi";

/** Câu tiếng Việt hiển thị trên nút dev theo HTTP status của /api/dev/login. */
export function devLoginMessage(status: number): string {
  if (status === 503) return "Chưa đặt DEV_LOGIN_EMAIL/DEV_LOGIN_PASSWORD trong .env.local.";
  return "Đăng nhập nhanh không được. Kiểm tra tài khoản thử.";
}
