import * as Sentry from "@sentry/nextjs";
import { buildSentryOptions } from "./config";

/** Chỉ được nạp động từ `src/instrumentation-client.ts` khi có DSN, sau khi trang tải xong. */
export function initSentryClient(dsn: string) {
  Sentry.init(buildSentryOptions(dsn));
}
