import type { Metadata } from "next";
import { Button } from "@/ui/Button";
import { PageHeader } from "@/ui/PageHeader";

export const metadata: Metadata = { title: "Không tìm thấy trang" };

export default function NotFound() {
  return (
    <main id="noi-dung" className="mx-auto flex max-w-xl flex-col gap-4 px-5 py-10">
      <PageHeader title="Không tìm thấy trang" mark="Không tìm thấy" meta="Đường dẫn này không có hoặc đã được đổi." />
      <div>
        <Button href="/">Về trang chính</Button>
      </div>
    </main>
  );
}
