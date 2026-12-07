/**
 * Làm sạch URL trước khi gửi thống kê: bỏ query và hash (có thể chứa token, mã xác nhận, luồng).
 * - URL tuyệt đối/tương đối hợp lệ: trả `origin + pathname` (tương đối: chỉ `pathname`).
 * - URL lỗi không phân tích được: trả `null` (không gửi).
 */
export function sanitizeAnalyticsUrl(url: string): string | null {
  try {
    const isAbsolute = /^[a-z][a-z0-9+.-]*:/i.test(url);
    const u = new URL(url, "http://placeholder.invalid");
    return isAbsolute ? u.origin + u.pathname : u.pathname;
  } catch {
    return null;
  }
}

const EXCLUDED_PREFIXES = ["/dev", "/api", "/auth/", "/xac-nhan-email"];

/** Đường dẫn không bao giờ gửi: trang dev, API, route callback auth. */
export function isExcludedAnalyticsPath(pathname: string): boolean {
  return EXCLUDED_PREFIXES.some((p) =>
    p.endsWith("/") ? pathname.startsWith(p) : pathname === p || pathname.startsWith(p + "/"),
  );
}

/** Dùng cho `beforeSend`: trả sự kiện đã bỏ query/hash, hoặc `null` để không gửi. */
export function sanitizeAnalyticsEvent<T extends { url: string }>(event: T): T | null {
  const clean = sanitizeAnalyticsUrl(event.url);
  if (clean === null) return null;
  const pathname = new URL(clean, "http://placeholder.invalid").pathname;
  if (isExcludedAnalyticsPath(pathname)) return null;
  return { ...event, url: clean };
}
