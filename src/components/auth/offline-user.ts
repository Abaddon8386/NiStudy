import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { ONBOARDED_MARK_PREFIX } from "@/lib/profile/onboarded-mark";

/**
 * Người dùng đã biết trên máy này khi không làm mới được phiên vì mất mạng (CODE-01, FR-27/28).
 * Dùng lại dấu `nihongo:onboarded:<userId>`: chỉ ghi khi đăng nhập thật, xóa khi đăng xuất/xóa tài khoản.
 * Đúng MỘT dấu thì đó là người dùng; 0 hoặc nhiều dấu thì không đoán (null).
 */
export function soleOnboardedUser(storage: Pick<Storage, "length" | "key" | "getItem">): string | null {
  let found: string | null = null;
  try {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (!k?.startsWith(ONBOARDED_MARK_PREFIX) || storage.getItem(k) !== "1") continue;
      const id = k.slice(ONBOARDED_MARK_PREFIX.length);
      if (!id) continue;
      if (found !== null) return null;
      found = id;
    }
  } catch {
    return null;
  }
  return found;
}

/**
 * Có phiên lưu trên máy nhưng không làm mới được vì không tới được máy chủ Auth: auth-js trả
 * `AuthRetryableFetchError` (fetch lỗi mạng hoặc 5xx; xem auth-js `lib/fetch.ts` handleError) và giữ phiên trong kho.
 * `error === null` mà không có phiên nghĩa là máy KHÔNG có phiên (kể cả khi offline); lỗi khác (ví dụ refresh
 * token bị từ chối 400) nghĩa là phiên đã chết thật.
 */
export function isNetworkSessionError(error: unknown): boolean {
  return isAuthRetryableFetchError(error);
}

const AUTH_COOKIE = /^sb-.+-auth-token(\.\d+)?$/;

/** Tên cookie phiên của @supabase/ssr trong `document.cookie` (khóa `sb-<ref>-auth-token`, có thể chia khúc `.0`, `.1`…). */
export function authCookieNames(cookieString: string): string[] {
  return cookieString
    .split(";")
    .map((c) => c.split("=")[0]?.trim() ?? "")
    .filter((n) => AUTH_COOKIE.test(n));
}

/**
 * Xóa phiên lưu trên thiết bị này khi `signOut({scope:"local"})` không xóa được: auth-js chỉ gỡ phiên sau khi đọc
 * được nó, mà offline lúc token hết hạn thì đọc phiên trả lỗi mạng và phiên ở lại (auth-js `_signOut`). Cookie do
 * @supabase/ssr ghi với Path=/ (DEFAULT_COOKIE_OPTIONS), không đặt Domain, nên xóa cùng phạm vi đó.
 */
export function clearLocalAuthCookies(): void {
  try {
    for (const name of authCookieNames(document.cookie)) {
      document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax`;
    }
  } catch {
    /* bỏ qua */
  }
}
