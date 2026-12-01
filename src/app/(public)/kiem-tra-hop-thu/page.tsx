import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/ui";
import { CheckInbox } from "@/components/auth/check-inbox";

export const metadata: Metadata = { title: "Kiểm tra hộp thư" };

export default function Page() {
  return (
    <AuthShell title="Kiểm tra hộp thư" mark="hộp thư" lead="Liên kết xác nhận đã gửi tới email của bạn, hết hạn sau 1 giờ.">
      <CheckInbox />
    </AuthShell>
  );
}
