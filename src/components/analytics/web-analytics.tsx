"use client";

import { Analytics } from "@vercel/analytics/next";
import { sanitizeAnalyticsEvent } from "@/lib/analytics-url";

// Chỉ đếm lượt xem trang: không custom event, không gắn user id. URL đã bỏ query/hash.
export function WebAnalytics() {
  return <Analytics beforeSend={sanitizeAnalyticsEvent} />;
}
