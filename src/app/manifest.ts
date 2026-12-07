import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NiStudy: học tiếng Nhật cho người Việt",
    short_name: "NiStudy",
    description: "Học tiếng Nhật N5–N4 cho người Việt: kana, từ vựng, kanji qua âm Hán Việt, ngữ pháp, đọc, nghe, nói. Ôn tập theo FSRS.",
    id: "/",
    lang: "vi",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f3f1ec",
    theme_color: "#1b6e66",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
