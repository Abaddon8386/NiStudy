/**
 * Bảng màu của tranh vẽ bằng code (lấy từ tranh Phú Sĩ hoàng hôn ở màn đăng nhập). Chỉ dùng trong
 * `src/components/art/`; token màu thương hiệu của app (`--teal`, `--seal`...) giữ nguyên ở globals.css.
 */
export const A = {
  night: "#141633",
  ink: "#1a1530",
  ink2: "#2a2347",
  violet: "#3b3b72",
  violetLight: "#5b5190",
  plum: "#5a3f86",
  rose: "#c8607a",
  coral: "#f39a6b",
  gold: "#ffd27a",
  sun: "#ffd84a",
  sunPale: "#fff1b8",
  snow: "#f3eef9",
  snowWarm: "#ffd9c4",
  cloud: "#f6b38e",
  cloudNear: "#ffcfb0",
  torii: "#c7352a",
  toriiLight: "#d13b2e",
  toriiDark: "#8f2219",
  petal: ["#ffd6e0", "#ffc0d0", "#f7a8c0", "#ffe3ea"],
  blossom: ["#d9809d", "#f4a3ba", "#fbd0dc"],
  wood: "#8a5a3c",
  woodLight: "#b07a54",
  woodDark: "#4b2f2a",
  paper: "#f3e6cf",
  trunk: "#2a1d2c",
} as const;

/** Font chữ Nhật trong tranh: dùng font đã nạp của app, có phương án dự phòng. */
export const ART_FONT = "var(--font-klee, 'Yu Mincho'), var(--font-noto-jp, 'Hiragino Sans'), 'Yu Mincho', serif";
export const ART_FONT_SANS = "var(--font-noto-jp, 'Hiragino Sans'), 'Hiragino Sans', 'Yu Gothic', sans-serif";
