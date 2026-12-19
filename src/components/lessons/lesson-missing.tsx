import { Button } from "@/ui/Button";
import { ExitLink } from "@/ui/ExitLink";

/** Địa chỉ bài sai định dạng (cấp hoặc số bài không hợp lệ). */
export function LessonMissing() {
  return (
    <main id="noi-dung" tabIndex={-1} className="mx-auto w-full max-w-[760px] px-4 pt-4 pb-10 lg:px-8 lg:pt-10">
      <header>
        <ExitLink href="/lo-trinh" />
      </header>
      <div className="px-4 py-16 text-center">
        <h1 className="text-[24px] leading-snug font-bold">Không có bài này</h1>
        <p className="mt-2 text-base text-ink-2">Địa chỉ bài không đúng.</p>
        <Button variant="lift" size="lg" className="mt-6" href="/lo-trinh">
          Về lộ trình
        </Button>
      </div>
    </main>
  );
}
