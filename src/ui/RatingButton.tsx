import type { CSSProperties } from "react";
import type { FsrsRating } from "@/lib/domain/fsrs";

/**
 * Màu nút theo mức (v3): Quên đỏ son, Khó nhớ nâu umber, Nhớ teal, Dễ vàng marker.
 * Chữ trên nền đạt AA: trắng/seal 4,8:1, trắng/umber 7,4:1, trắng/teal 6,1:1, mực/marker 11,8:1.
 * `edge`: màu bóng đáy đặc (.press-3d), tối hơn nền.
 */
const TONE: Record<FsrsRating, { cls: string; edge: string }> = {
  1: { cls: "bg-seal text-white", edge: "#8a2219" },
  2: { cls: "bg-umber text-white", edge: "#45291a" },
  3: { cls: "bg-teal text-white", edge: "#0e4440" },
  4: { cls: "bg-marker text-ink", edge: "#a07f12" },
};

/**
 * Nút chấm thẻ (Quên / Khó nhớ / Nhớ / Dễ): khối màu có bóng đáy đặc, nhấn thì lún (.press-3d, 80ms).
 * Nhãn 18px, dòng phụ 14px "ôn lại sau 10 phút", số phím ở góc (14px) chỉ hiện khi có bàn phím
 * (hover:hover và pointer:fine). Vùng bấm ≥68px.
 */
export function RatingButton({
  rating,
  label,
  interval,
  onClick,
}: {
  rating: FsrsRating;
  label: string;
  /** Khoảng ôn kế tiếp, ví dụ "10 phút"; null khi chưa tính được. */
  interval: string | null;
  onClick: () => void;
}) {
  const t = TONE[rating];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-keyshortcuts={String(rating)}
      data-rating={rating}
      style={{ "--press-edge": t.edge } as CSSProperties}
      className={`press-3d relative flex min-h-[68px] flex-col items-center justify-center rounded-[20px] border-2 border-ink px-2 pt-3 pb-2 ${t.cls}`}
    >
      <span
        aria-hidden="true"
        className="absolute top-1.5 left-2.5 hidden text-[14px] leading-none font-bold [@media(hover:hover)_and_(pointer:fine)]:block"
      >
        {rating}
      </span>
      <span className="text-[18px] leading-[1.3] font-bold">{label}</span>
      <span className="min-h-[18px] text-[14px] leading-[1.3]">
        {interval ? (
          <>
            <span className="sr-only">, ôn lại sau {interval}</span>
            <span aria-hidden="true">ôn lại sau {interval}</span>
          </>
        ) : null}
      </span>
    </button>
  );
}
