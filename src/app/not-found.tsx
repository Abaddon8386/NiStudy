import type { Metadata } from "next";
import { Button } from "@/ui/Button";
import { Logo } from "@/ui/Logo";
import { PageHeader } from "@/ui/PageHeader";
import { Seal } from "@/ui/Seal";

export const metadata: Metadata = { title: "Không tìm thấy trang" };

export default function NotFound() {
  return (
    <main id="noi-dung" className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center gap-4 px-5 py-10">
      <div className="mb-4 flex items-center justify-between gap-4">
        <Logo />
        <Seal char="迷" size={56} rotate={-8} stamp />
      </div>
      <PageHeader title="Không tìm thấy trang" mark="Không tìm thấy" meta="Đường dẫn này không có hoặc đã được đổi." />
      <div>
        <Button href="/">Về trang chính</Button>
      </div>
    </main>
  );
}
