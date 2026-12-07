import { withSerwist } from "@serwist/turbopack";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Header bảo mật cho mọi đường dẫn. CSP chỉ có frame-ancestors (chống nhúng khung), chưa làm CSP đầy đủ.
  // Micro chỉ cho chính trang (luyện nói /noi dùng ghi âm); camera, vị trí tắt.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
        ],
      },
    ];
  },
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
