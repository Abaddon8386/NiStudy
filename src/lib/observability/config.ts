import { scrubBreadcrumb, scrubEvent } from "./scrub";

/**
 * DSN: client đọc `NEXT_PUBLIC_SENTRY_DSN` (nhúng lúc build). Máy chủ/edge đọc `SENTRY_DSN`,
 * không có thì dùng chính biến public ở trên, nên chỉ cần đặt một biến. Trống = Sentry tắt hoàn toàn.
 */
export function getServerDsn(): string | undefined {
  return process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN || undefined;
}

/**
 * Tùy chọn khởi tạo dùng chung (client, node, edge). Chỉ báo lỗi:
 * không tracing, replay, profiling, feedback, logs; không PII; mọi dữ liệu qua bộ lọc.
 * Cố ý KHÔNG đặt tracesSampleRate / replaysSessionSampleRate / profilesSampleRate.
 */
export function buildSentryOptions(dsn: string) {
  return {
    dsn,
    sendDefaultPii: false,
    enableLogs: false,
    maxBreadcrumbs: 30,
    // Bỏ tích hợp tracing mà SDK Next.js tự thêm; lỗi vẫn bắt qua global handlers.
    integrations: <T extends { name: string }>(defaults: T[]) =>
      defaults.filter((i) => !/tracing|replay|feedback|profil/i.test(i.name)),
    beforeSend: scrubEvent,
    beforeSendTransaction: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  };
}
