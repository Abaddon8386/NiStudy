/**
 * Báo lỗi từ error boundary tới Sentry. Không import tĩnh SDK (giữ JS đầu nhỏ): chỉ nạp động khi có
 * `NEXT_PUBLIC_SENTRY_DSN`. Nếu SDK chưa khởi tạo xong thì sự kiện bị bỏ (cùng đánh đổi với instrumentation-client).
 */
export function reportError(error: unknown): void {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  import("@sentry/nextjs")
    .then((Sentry) => {
      Sentry.captureException(error);
    })
    .catch(() => {
      /* không tải được SDK (offline, bị chặn): bỏ qua */
    });
}
