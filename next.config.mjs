import { withSerwist } from "@serwist/turbopack";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Route trang duyệt chỉ chạy khi `next dev` (production trả 404). Turbopack không đoán được đường dẫn
  // đọc/ghi động nên kéo cả project vào hàm serverless; loại file dự án khỏi trace của route này.
  outputFileTracingExcludes: {
    "/api/dev/duyet": [
      "./*.md",
      "./LICENSE",
      "./data/**",
      "./docs/**",
      "./public/**",
      "./scripts/**",
      "./src/**",
      "./supabase/**",
      "./tests/**",
      "./.github/**",
      "./.claude/**",
    ],
  },
};

export default withSerwist(nextConfig);
