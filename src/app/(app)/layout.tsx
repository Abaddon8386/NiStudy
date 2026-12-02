import { AuthGuard } from "@/components/auth/auth-guard";
import { AppShell } from "@/components/shell/app-shell";
import { JP_FONT_CLASSES } from "@/ui/jp-fonts";

// Nhóm (app) cần chữ Nhật ngay (thẻ ôn, kana): nạp font theo đường thường. `contents` để lớp biến font
// không thêm hộp nào vào bố cục.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`contents ${JP_FONT_CLASSES.join(" ")}`}>
      <AuthGuard>
        <AppShell>{children}</AppShell>
      </AuthGuard>
    </div>
  );
}
