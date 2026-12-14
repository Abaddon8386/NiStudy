import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// Next.js 16: "middleware" đổi tên thành "proxy".
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Bỏ qua: tĩnh Next, ảnh tối ưu, service worker (/serwist/*), manifest, biểu tượng,
    // âm thanh VOICEVOX (/audio/), trang nguồn dữ liệu công khai và tệp có đuôi tĩnh
    // (clip/video không cần làm mới phiên: mỗi clip một lần getClaims là thừa).
    "/((?!_next/static|_next/image|serwist|manifest\\.webmanifest|favicon\\.ico|icons|media|audio/|nguon-du-lieu|chinh-sach-rieng-tu|dieu-khoan|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|js|json|txt|xml|mp3|m4a|wav|mp4|woff2)$).*)",
  ],
};
