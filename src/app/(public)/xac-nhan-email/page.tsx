import type { Metadata } from "next";

import { AuthLink, AuthShell } from "@/components/auth/ui";
import { planConfirmForm } from "@/lib/auth/confirm";
import { Button } from "@/ui/Button";
import { Notice } from "@/ui/Notice";

// Trang chứa token trong URL: không lập chỉ mục, không gửi Referer sang nguồn khác.
export const metadata: Metadata = {
  title: "Xác nhận email",
  robots: { index: false, follow: false },
  // "same-origin", không phải "no-referrer": no-referrer làm Chrome gửi Origin: null cho POST và route POST sẽ trả 403.
  referrer: "same-origin",
};

type Search = Record<string, string | string[] | undefined>;

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const form = new FormData();
  for (const key of ["token_hash", "type", "luong"]) {
    const v = sp[key];
    if (typeof v === "string") form.set(key, v);
  }
  const plan = planConfirmForm(form);

  if (!plan) {
    return (
      <AuthShell title="Liên kết không hợp lệ" mark="không hợp lệ">
        <div className="flex flex-col gap-4">
          <Notice tone="error">Liên kết này thiếu thông tin hoặc đã sai. Hãy mở lại liên kết trong email, hoặc yêu cầu email mới.</Notice>
          <div className="flex justify-center">
            <AuthLink href="/dang-nhap" strong>
              ← Về đăng nhập
            </AuthLink>
          </div>
        </div>
      </AuthShell>
    );
  }

  const recovery = plan.type === "recovery";
  return (
    <AuthShell
      title={recovery ? "Đặt lại mật khẩu" : "Xác nhận email"}
      mark={recovery ? "mật khẩu" : "email"}
      lead={recovery ? "Bấm nút để đặt mật khẩu mới." : "Bấm nút để hoàn tất đăng ký."}
    >
      <form method="post" action="/auth/confirm" className="flex flex-col gap-4">
        <input type="hidden" name="token_hash" value={plan.tokenHash} />
        <input type="hidden" name="type" value={plan.type} />
        {recovery && <input type="hidden" name="luong" value="dat-lai" />}
        <Button type="submit" size="lg" className="w-full">
          {recovery ? "Tiếp tục đặt mật khẩu mới" : "Xác nhận và bắt đầu"}
        </Button>
      </form>
    </AuthShell>
  );
}
