import Link from "next/link";
import type { CSSProperties } from "react";
import type { SessionSummary } from "@/lib/domain/session";
import { Notice } from "@/ui/Notice";
import { Seal } from "@/ui/Seal";
import { CountUp } from "@/ui/motion/CountUp";
import { NightSky } from "@/components/celebrate/NightSky";
import { RejectedNotice } from "./rejected-notice";
import { milestoneLine } from "@/lib/domain/streak-milestones";
import { Button } from "@/ui/Button";
import { LevelUpOffer, type LevelOfferState } from "./level-up-offer";
import "./review-v3.css";

const RATINGS = [
  [1, "Quên", "var(--seal)"],
  [2, "Khó nhớ", "var(--umber)"],
  [3, "Nhớ", "var(--teal)"],
  [4, "Dễ", "var(--marker)"],
] as const;

const bigBtn =
  "press-3d inline-flex min-h-14 items-center justify-center rounded-full border-2 border-ink px-8 text-[18px] font-bold";

/**
 * Tổng kết phiên ôn (S-08) v3: khối trời đêm có pháo hoa hanabi + anh đào (chạy một lần sau khi xong phiên,
 * có nút bỏ qua), dấu triện 学 đóng xuống, XP phiên (= số thẻ khác nhau) đếm lên, phân bố Quên/Khó nhớ/Nhớ/Dễ.
 */
export function ReviewSummary({
  summary,
  pending,
  rejected = 0,
  onDismissRejected,
  milestone = null,
  levelOffer = null,
  onContinue,
}: {
  summary: SessionSummary;
  pending: number;
  rejected?: number;
  onDismissRejected?: () => void;
  /** Mốc chuỗi ngày vừa chạm lần đầu (3, 7, 14...). */
  milestone?: number | null;
  /** Cấp hồ sơ + đã hết thẻ mới (FR-06); null thì không đề nghị. */
  levelOffer?: LevelOfferState | null;
  /** Có thì hiện "Ôn tiếp" (phiên ôn bớt: còn thẻ cũ chưa ôn). */
  onContinue?: () => void;
}) {
  return (
    <div className="rv-stage min-h-dvh w-full">
      <main
        id="noi-dung"
        tabIndex={-1}
        className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-center gap-5 px-4 py-6 lg:max-w-[640px] lg:px-0"
      >
        <NightSky fireworks={summary.total > 0}>
          <div className="flex items-center gap-4">
            <Seal char="学" size={88} rotate={-8} stamp />
            <div>
              <h1 className="text-[40px] leading-[1.1] font-extrabold lg:text-[48px]">Xong rồi.</h1>
              <p className="mt-1 text-base">Phiên ôn hôm nay</p>
            </div>
          </div>
          <div className="mt-6 flex items-baseline gap-3">
            <p className="text-[96px] leading-[0.95] font-extrabold tracking-[-2px] text-marker tabular-nums lg:text-[120px]">
              <span className="mr-1 inline-block align-[0.1em] text-[0.7em]">+</span>
              <CountUp value={summary.xp} />
            </p>
            <p className="text-[24px] leading-[1.25] font-bold">XP</p>
          </div>
          <p className="mt-2 text-[18px]">{`${summary.total} lượt ôn · ${summary.newCards} thẻ mới`}</p>

          <dl className="mt-6 grid grid-cols-4 gap-2">
            {RATINGS.map(([r, label, color]) => (
              <div
                key={r}
                style={{ "--bar": color } as CSSProperties}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-ink bg-paper px-1 pt-2 pb-3 text-center text-ink shadow-[inset_0_6px_0_var(--bar)]"
              >
                <dt className="mt-1 text-[14px] leading-tight text-ink-2">{label}</dt>
                <dd className="text-[28px] leading-tight font-extrabold">{summary.byRating[r]}</dd>
              </div>
            ))}
          </dl>
        </NightSky>

        {milestone ? (
          <section
            aria-label="Mốc chuỗi ngày"
            data-testid="streak-milestone"
            className="slab flex items-center gap-4 rounded-[28px] bg-paper p-5"
            style={{ "--slab-shadow": "var(--marker)" } as CSSProperties}
          >
            <Seal char="連" size={72} rotate={6} stamp />
            <div>
              <h2 className="text-[24px] leading-tight font-extrabold">{`Chuỗi ${milestone} ngày!`}</h2>
              <p className="mt-1 text-base">{milestoneLine(milestone)}</p>
            </div>
          </section>
        ) : null}

        <div data-testid="send-status" role="status">
          {pending > 0 ? <Notice tone="warn">{`Còn ${pending} lượt chưa gửi, sẽ thử lại.`}</Notice> : null}
        </div>

        <RejectedNotice count={rejected} onDismiss={onDismissRejected} />

        <LevelUpOffer offer={levelOffer} />

        <div className="flex flex-col gap-4">
          {onContinue ? (
            <Button variant="lift" size="xl" onClick={onContinue} data-testid="continue-review">
              Ôn tiếp
            </Button>
          ) : null}
          <Link href="/" className={`${bigBtn} bg-marker text-ink`}>
            Về trang chính
          </Link>
          <Link href="/trac-nghiem" className={`${bigBtn} bg-paper text-ink`}>
            Làm trắc nghiệm
          </Link>
        </div>
      </main>
    </div>
  );
}
