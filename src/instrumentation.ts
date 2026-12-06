import type { Instrumentation } from "next";
import { getServerDsn } from "@/lib/observability/config";

// Báo lỗi phía máy chủ (Sentry), chỉ khi có SENTRY_DSN (hoặc NEXT_PUBLIC_SENTRY_DSN). Không DSN: không nạp SDK.
export async function register() {
  const dsn = getServerDsn();
  if (!dsn) return;
  if (process.env.NEXT_RUNTIME === "nodejs" || process.env.NEXT_RUNTIME === "edge") {
    const [Sentry, { buildSentryOptions }] = await Promise.all([
      import("@sentry/nextjs"),
      import("@/lib/observability/config"),
    ]);
    Sentry.init(buildSentryOptions(dsn));
  }
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!getServerDsn()) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(...args);
};
