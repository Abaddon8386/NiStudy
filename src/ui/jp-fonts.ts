import { Klee_One, Noto_Sans_JP } from "next/font/google";

// Hai họ chữ Nhật có hàng trăm lát unicode-range (CSS lớn). Khai báo ở root layout thì CSS này
// chặn render của MỌI trang. Tách ra module riêng, chỉ nạp sau khi trang đã hiện (xem jp-fonts-loader).
const notoJp = Noto_Sans_JP({
  // Bản biến thiên: một bộ @font-face cho mọi độ đậm (ba độ đậm rời nhân ba CSS mà dùng chung file font).
  weight: "variable",
  variable: "--font-noto-jp",
  display: "swap",
  preload: false,
});

const klee = Klee_One({
  weight: "600",
  variable: "--font-klee",
  display: "swap",
  preload: false,
});

export const JP_FONT_CLASSES = [notoJp.variable, klee.variable];
