import Link from "next/link";
import { Button } from "@/ui/Button";
import { Logo } from "@/ui/Logo";
import { PageHeader } from "@/ui/PageHeader";
import { SectionTitle } from "@/ui/SectionTitle";

export const LEGAL_EFFECTIVE = "01/12/2026";
export const ISSUES_URL = "https://github.com/Abaddon8386/NiStudy/issues";
export const FEEDBACK_URL = "https://github.com/Abaddon8386/NiStudy/issues/new?template=beta-feedback.yml";

const navCls = "inline-flex min-h-11 items-center underline underline-offset-4";

/** Khung chung cho trang pháp lý công khai (chính sách quyền riêng tư, điều khoản), cùng kiểu trang Nguồn dữ liệu. */
export function LegalPage({
  title,
  mark,
  meta,
  children,
}: {
  title: string;
  mark: string;
  meta: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-paper lg:bg-ground">
      <header className="mx-auto flex w-full max-w-[760px] items-center justify-between gap-3 px-4 py-3 lg:px-0 lg:pt-6">
        <Link href="/gioi-thieu" className="inline-flex min-h-11 items-center rounded-full">
          <Logo />
        </Link>
        <Button href="/" variant="secondary">
          Về trang chính
        </Button>
      </header>
      <main id="noi-dung" tabIndex={-1} className="mx-auto w-full max-w-[760px] px-4 pt-6 pb-12 lg:px-0">
        <PageHeader title={title} mark={mark} meta={meta} />
        <div className="mt-8 flex flex-col gap-8">{children}</div>
        <nav aria-label="Trang liên quan" className="mt-10 flex flex-wrap gap-x-4">
          <Link className={navCls} href="/chinh-sach-rieng-tu">
            Chính sách quyền riêng tư
          </Link>
          <Link className={navCls} href="/dieu-khoan">
            Điều khoản sử dụng
          </Link>
          <Link className={navCls} href="/nguon-du-lieu">
            Nguồn dữ liệu
          </Link>
          <a className={navCls} href={FEEDBACK_URL} target="_blank" rel="noopener noreferrer">
            Góp ý<span className="sr-only"> (mở tab mới)</span>
          </a>
        </nav>
      </main>
    </div>
  );
}

export function LegalSection({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <SectionTitle id={id}>{title}</SectionTitle>
      <div className="mt-3 flex flex-col gap-3 text-base">{children}</div>
    </section>
  );
}

export function ContactLink() {
  return (
    <a className="underline underline-offset-4" href={ISSUES_URL} rel="noopener noreferrer">
      trang GitHub Issues của dự án
    </a>
  );
}
