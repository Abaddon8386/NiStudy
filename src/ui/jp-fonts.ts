import { Klee_One, Noto_Sans_JP } from "next/font/google";

// Hai họ chữ Nhật có hàng trăm lát unicode-range (~380KB CSS thô). Khai báo ở root layout thì CSS này
// chặn render của MỌI trang. Tách ra module riêng, chỉ nạp sau khi trang đã hiện (xem jp-fonts-loader).
const notoJp = Noto_Sans_JP({
  weight: ["400", "500", "700"],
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
