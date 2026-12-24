/** Phân loại lỗi Supabase Auth (FR-01, FR-02, NFR-24). Hàm thuần, không phụ thuộc SDK. */
export type AuthErrorKind = "rate_limit" | "already_exists" | "other";

const RATE_LIMIT_CODES = new Set(["over_request_rate_limit", "over_email_send_rate_limit"]);
const EXISTS_CODES = new Set(["user_already_exists", "email_exists"]);

export function classifyAuthError(
  error: { status?: number | null; code?: string | null } | null | undefined,
): AuthErrorKind {
  if (!error) return "other";
  if (error.status === 429 || (error.code && RATE_LIMIT_CODES.has(error.code))) return "rate_limit";
  if (error.code && EXISTS_CODES.has(error.code)) return "already_exists";
  return "other";
}

/** Kết quả đăng nhập thất bại, để chọn câu báo đúng nguyên nhân. */
export type SignInFailure = "network" | "server" | "rate_limit" | "invalid";

/**
 * `AuthRetryableFetchError` của auth-js: status 0 = fetch lỗi (mất mạng), 502/503/504 = máy chủ Auth lỗi.
 * Dựa vào tên + status để không phụ thuộc SDK.
 */
export function classifySignInFailure(
  error: { name?: string; status?: number | null; code?: string | null },
  online: boolean,
): SignInFailure {
  if (error.name === "AuthRetryableFetchError") {
    return !online || !error.status ? "network" : "server";
  }
  if (!online) return "network";
  if (typeof error.status === "number" && error.status >= 500) return "server";
  return classifyAuthError(error) === "rate_limit" ? "rate_limit" : "invalid";
}

/** Lỗi không tải được chunk tải lười (mất mạng khi `import()`), khác lỗi logic trong code. */
export function isChunkLoadFailure(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === "ChunkLoadError") return true;
  return (
    error instanceof TypeError &&
    /dynamically imported module|importing a module script|failed to fetch|load failed/i.test(error.message)
  );
}

export const AUTH_MESSAGES = {
  passwordTooShort: "Mật khẩu cần tối thiểu 8 ký tự",
  passwordMismatch: "Hai mật khẩu chưa khớp.",
  rateLimit: "Bạn thao tác quá nhanh. Hãy thử lại sau ít phút.",
  generic: "Có lỗi xảy ra. Hãy thử lại.",
  server: "Máy chủ đang bận. Hãy thử lại sau ít phút.",
  network: "Không kết nối được mạng. Hãy kiểm tra kết nối rồi thử lại.",
  invalidLogin: "Email hoặc mật khẩu không đúng.",
  resent: "Nếu email này đăng ký được, bạn sẽ nhận được email trong ít phút.",
  resetSent: "Nếu email này có tài khoản, bạn sẽ nhận được liên kết đặt lại mật khẩu trong ít phút.",
} as const;

export const MIN_PASSWORD_LENGTH = 8;
