/**
 * Dấu "đã qua Khởi đầu" trong localStorage, khóa theo user id. Chỉ là gợi ý để hiện nội dung sớm;
 * máy chủ vẫn là nguồn đúng (AuthGuard kiểm `profiles.onboarded_at` ở nền). Không chứa dữ liệu cá nhân
 * ngoài user id trong tên khóa. clearLocalData xóa theo tiền tố khi đăng xuất / xóa tài khoản.
 */
export const ONBOARDED_MARK_PREFIX = "nihongo:onboarded:";

const key = (userId: string) => `${ONBOARDED_MARK_PREFIX}${userId}`;

export function hasOnboardedMark(userId: string): boolean {
  try {
    return localStorage.getItem(key(userId)) === "1";
  } catch {
    return false;
  }
}

export function setOnboardedMark(userId: string): void {
  try {
    localStorage.setItem(key(userId), "1");
  } catch {
    /* bỏ qua */
  }
}

export function clearOnboardedMark(userId: string): void {
  try {
    localStorage.removeItem(key(userId));
  } catch {
    /* bỏ qua */
  }
}
