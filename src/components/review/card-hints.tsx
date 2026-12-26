import { buttonClasses } from "@/ui/button-styles";
import type { Hint } from "@/lib/domain/hints";

// Mỗi tầng ~ nhãn 14px + chữ 20px; dành sẵn chiều cao để nút "Lật thẻ" đứng yên khi lộ gợi ý.
const TIER_H = 54;
const BUTTON_H = 44;

/** Khu gợi ý theo tầng ở mặt trước thẻ: bấm "Gợi ý" (hoặc phím H) lộ thêm một tầng. */
export function CardHints({ hints, shown, onReveal }: { hints: Hint[]; shown: number; onReveal: () => void }) {
  if (hints.length === 0) return null;
  const left = hints.length - shown;
  return (
    <div
      className="flex w-full flex-col items-center justify-end gap-1 pb-3"
      style={{ minHeight: hints.length * TIER_H + BUTTON_H + 16 }}
      data-testid="card-hints"
    >
      <div aria-live="polite" className="flex w-full flex-col gap-1">
        {hints.slice(0, shown).map((h) => (
          <p key={h.label} className="flex flex-col items-center leading-tight" data-testid="hint-tier">
            <span className="text-[14px] text-ink-2">{h.label}</span>
            <span
              lang={h.ja ? "ja" : undefined}
              className={`text-[20px] font-bold [overflow-wrap:anywhere] ${h.ja ? "font-jp" : ""}`}
            >
              {h.text}
            </span>
          </p>
        ))}
      </div>
      <div className="flex" style={{ minHeight: BUTTON_H }}>
        {left > 0 ? (
          <button
            type="button"
            onClick={onReveal}
            data-testid="hint-btn"
            aria-keyshortcuts="H"
            className={buttonClasses("secondary", "md")}
          >
            Gợi ý ({shown + 1}/{hints.length})
            <kbd
              aria-hidden="true"
              className="hidden rounded-md bg-sand px-1.5 font-sans text-[14px] font-medium [@media(hover:hover)_and_(pointer:fine)]:inline-flex"
            >
              H
            </kbd>
          </button>
        ) : null}
      </div>
    </div>
  );
}
