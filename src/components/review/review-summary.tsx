import type { SessionSummary } from "@/lib/domain/session";
import { Button } from "@/ui/Button";
import { Notice } from "@/ui/Notice";
import { RejectedNotice } from "./rejected-notice";
import { Art } from "@/components/art/Art";
import { Seal } from "@/ui/Seal";
import { CountUp } from "@/ui/motion/CountUp";
import "./celebrate.css";

const RATINGS = [
  [1, "Quên"],
  [2, "Khó nhớ"],
  [3, "Nhớ"],
  [4, "Dễ"],
] as const;

// Vị trí và màu của các mảnh ăn mừng (trang trí, chạy một lần ~900ms; reduced-motion thì ẩn).
const CONFETTI = [
  ["8%", "marker", 0],
  ["19%", "seal", 60],
  ["31%", "paper", 20],
  ["44%", "marker", 90],
  ["56%", "seal", 40],
  ["68%", "paper", 110],
  ["79%", "marker", 10],
  ["90%", "seal", 70],
] as const;

/** Tổng kết phiên ôn (S-08): khối teal có dấu triện, XP phiên (= số lượt) thật lớn, phân bố Quên/Khó nhớ/Nhớ/Dễ. */
export function ReviewSummary({
  summary,
  pending,
  rejected = 0,
  onDismissRejected,
}: {
  summary: SessionSummary;
  pending: number;
  rejected?: number;
  onDismissRejected?: () => void;
}) {
  return (
    <main
      id="noi-dung"
      tabIndex={-1}
      className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-center gap-4 bg-ground px-4 py-6 lg:max-w-[640px] lg:px-0"
    >
      <section className="relative overflow-hidden rounded-[32px] bg-teal p-6 text-white lg:p-10">
        <div aria-hidden="true" className="celebrate">
          {CONFETTI.map(([left, color, delay]) => (
            <span key={left} className={`confetti confetti-${color}`} style={{ left, animationDelay: `${delay}ms` }} />
          ))}
        </div>
        <Art scene="on-tap" className="art-fade-b -mx-6 -mt-6 mb-5 h-[120px] lg:-mx-10 lg:-mt-10 lg:mb-6 lg:h-[170px]" />
        <div className="relative flex items-center gap-4">
          <Seal char="学" size={88} rotate={-8} stamp />
          <div>
            <h1 className="text-[40px] leading-[1.1] font-extrabold lg:text-[48px]">Xong rồi.</h1>
            <p className="mt-1 text-base">Phiên ôn hôm nay</p>
          </div>
        </div>
        <div className="relative mt-5 flex items-baseline gap-3">
          <p className="text-[96px] leading-[0.95] font-extrabold tracking-[-2px] tabular-nums lg:text-[120px]">
            <span className="mr-1 inline-block align-[0.1em] text-[0.7em]">+</span>
            <CountUp value={summary.total} />
          </p>
          <p className="text-[24px] leading-[1.25] font-bold">XP</p>
        </div>
        <p className="relative mt-2 text-[18px]">{`${summary.total} lượt ôn · ${summary.newCards} thẻ mới`}</p>

        <dl className="relative mt-6 grid grid-cols-4 gap-2">
          {RATINGS.map(([r, label]) => (
            <div key={r} className="rounded-2xl bg-paper px-1 py-3 text-center text-ink">
              <dt className="text-[14px] leading-tight text-ink-2">{label}</dt>
              <dd className="text-[28px] leading-tight font-extrabold">{summary.byRating[r]}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div data-testid="send-status" role="status">
        {pending > 0 ? <Notice tone="warn">{`Còn ${pending} lượt chưa gửi, sẽ thử lại.`}</Notice> : null}
      </div>

      <RejectedNotice count={rejected} onDismiss={onDismissRejected} />

      <div className="flex flex-col gap-3">
        <Button href="/" size="lg">
          Về trang chính
        </Button>
        <Button href="/trac-nghiem" size="lg" variant="secondary">
          Làm trắc nghiệm
        </Button>
      </div>
    </main>
  );
}
