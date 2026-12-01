import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewApp } from "./review-app";

export const metadata: Metadata = { title: "Duyệt nội dung", robots: { index: false, follow: false } };

/** Trang duyệt nội dung nháp; chỉ có khi chạy dev (production trả 404). */
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ReviewApp endpoint="/api/dev/duyet" />;
}
