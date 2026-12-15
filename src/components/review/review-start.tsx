import type { CSSProperties } from "react";
import { Button } from "@/ui/Button";
import { ExitLink } from "@/ui/ExitLink";
import { toneClass } from "@/ui/skills";
import { COMEBACK_BATCH } from "@/lib/domain/comeback";
import { kindInfo } from "./kind-band";
import { LevelUpOffer, type LevelOfferState } from "./level-up-offer";
import type { StartSummary } from "./start-summary";

/**
 * Màn "Hôm nay ôn" trước phiên: cho biết sẽ ôn gì (số thẻ, loại, vài mặt trước, thời gian) từ chính hàng chờ đã tải.
 * Không lộ nghĩa/cách đọc. Nút bắt đầu do phiên điều khiển (Enter/Space), thẻ đầu hiện ngay khi bấm.
 */
export function ReviewStart({
  summary,
  onStart,
  comeback = false,
  levelOffer = null,
}: {
  summary: StartSummary;
  /** `limited`: chỉ ôn COMEBACK_BATCH thẻ cũ nhất, chưa học thẻ mới. */
  onStart: (limited: boolean) => void;
  /** Có nhiều thẻ dồn lại: hiện gợi ý ôn bớt trước. */
  comeback?: boolean;
  /** Đề nghị chuyển cấp khi hết thẻ mới (FR-06); đặt dưới cùng, không chen vào luồng chính. */
  levelOffer?: LevelOfferState | null;
}) {
  const { total, due, fresh, kinds, samples, minutes } = summary;
  return (
    <div data-testid="review-start" className="flex flex-1 flex-col gap-5">
      <header className="flex items-center">
        <ExitLink />
      </header>
      <h1 className="text-[32px] leading-[1.15] font-extrabold">Hôm nay ôn</h1>

      <section
        aria-label="Tóm tắt phiên ôn"
        className="slab rounded-[28px] bg-teal p-6 text-paper"
        style={{ "--slab-shadow": "var(--ink)" } as CSSProperties}
      >
        <p className="flex items-baseline gap-2">
          <span data-testid="start-total" className="text-[64px] leading-none font-extrabold tabular-nums">
            {total}
          </span>
          <span className="text-[22px] font-bold">thẻ</span>
        </p>
        <p className="mt-3 text-base font-medium">
          <span data-testid="start-due">{due} đến hạn</span>
          <span aria-hidden="true"> · </span>
          <span data-testid="start-new">{fresh} thẻ mới</span>
        </p>
        <p data-testid="start-minutes" className="mt-1 text-base">
          Khoảng {minutes} phút
        </p>
      </section>

      <ul aria-label="Theo loại thẻ" className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 min-[480px]:gap-3">
        {kinds.map(({ kind, count }) => {
          const k = kindInfo(kind);
          return (
            <li
              key={kind}
              data-testid={`start-kind-${kind}`}
              className="flex min-h-12 items-center gap-3 rounded-2xl border-2 border-ink bg-paper px-3 py-2"
            >
              <span
                aria-hidden="true"
                lang="ja"
                className={`font-jp flex size-10 shrink-0 items-center justify-center rounded-xl text-[22px] leading-none font-bold ${toneClass[k.tone]}`}
              >
                {k.glyph}
              </span>
              <span className="min-w-0 flex-1 text-base leading-tight font-bold whitespace-nowrap">{k.label}</span>
              <span className="text-[20px] font-extrabold tabular-nums">{count}</span>
            </li>
          );
        })}
      </ul>

      <p data-testid="start-forget-note" className="text-[14px] leading-snug text-ink-2">
        Thẻ bạn chọn &ldquo;Quên&rdquo; sẽ quay lại cuối phiên, nên số thẻ có thể tăng lên.
      </p>

      {samples.length > 0 ? (
        <div>
          <p className="text-[14px] font-bold text-ink-2">Có thể gặp</p>
          <ul data-testid="start-samples" className="mt-2 flex flex-wrap gap-2">
            {samples.map((s) => (
              <li
                key={s.id}
                lang="ja"
                className="font-kanji min-h-11 rounded-xl border-2 border-ink bg-paper px-3 py-1 text-[24px] leading-[1.4] font-semibold [overflow-wrap:anywhere]"
              >
                {s.text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {comeback ? (
        <section
          aria-label="Gợi ý quay lại sau khi nghỉ"
          data-testid="comeback"
          className="slab mt-auto rounded-[28px] bg-paper p-5 lg:mt-2"
          style={{ "--slab-shadow": "var(--marker)" } as CSSProperties}
        >
          <p className="text-[20px] leading-snug font-extrabold">
            Bạn có {due} thẻ dồn lại. Ôn {COMEBACK_BATCH} thẻ cũ trước, tạm chưa học thẻ mới?
          </p>
          <p className="mt-1 text-[14px] leading-snug text-ink-2">Phần còn lại ôn tiếp sau, không mất thẻ nào.</p>
          <div className="mt-4 flex flex-col gap-3">
            <Button variant="lift" size="xl" kbd="Enter" onClick={() => onStart(true)} className="w-full whitespace-nowrap" data-testid="start-limited" autoFocus>
              Ôn {COMEBACK_BATCH} thẻ trước
            </Button>
            <Button variant="secondary" size="lg" onClick={() => onStart(false)} className="w-full" data-testid="start-all">
              Ôn hết như bình thường
            </Button>
          </div>
        </section>
      ) : (
        <Button variant="lift" size="xl" kbd="Enter" onClick={() => onStart(false)} className="mt-auto w-full lg:mt-2" data-testid="start-review" autoFocus>
          Bắt đầu ôn
        </Button>
      )}
      <LevelUpOffer offer={levelOffer} />
    </div>
  );
}
