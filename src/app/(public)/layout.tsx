import { JpFontsLoader } from "@/ui/jp-fonts-loader";

// Trang công khai/auth: font Nhật nạp sau khi trang đã hiện để không chặn LCP (xem jp-fonts-loader).
// Nhóm (app) nạp sẵn font ở layout riêng vì luồng học luôn cần chữ Nhật ngay.
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JpFontsLoader />
      {children}
    </>
  );
}
