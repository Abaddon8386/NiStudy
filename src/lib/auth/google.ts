/** Nút Google chỉ hiện khi bật cờ (provider đã bật ở Supabase). Giá trị được nhúng lúc build. */
export function googleEnabled(flag: string | undefined = process.env.NEXT_PUBLIC_AUTH_GOOGLE): boolean {
  return flag === "1";
}

export const GOOGLE_MESSAGES = {
  cancelled: "Bạn đã hủy đăng nhập bằng Google. Bạn có thể thử lại hoặc dùng email.",
  failed: "Chưa đăng nhập được bằng Google. Hãy thử lại hoặc dùng email.",
} as const;

/**
 * Thông báo từ query của trang đăng nhập: `loi=google|google-huy` (do /auth/confirm chuyển về) hoặc
 * `error` do nhà cung cấp trả thẳng về. Không bao giờ hiển thị `error_description` (dữ liệu từ ngoài).
 */
export function googleErrorMessage(params: { get(name: string): string | null }): string {
  const loi = params.get("loi");
  const error = params.get("error");
  if (loi === "google-huy" || error === "access_denied") return GOOGLE_MESSAGES.cancelled;
  if (loi === "google" || error) return GOOGLE_MESSAGES.failed;
  return "";
}
