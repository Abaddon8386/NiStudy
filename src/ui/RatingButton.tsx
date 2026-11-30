import type { FsrsRating } from "@/lib/domain/fsrs";

const TONE: Record<FsrsRating, string> = {
  1: "border-bad bg-paper text-bad",
  2: "border-ink bg-paper text-ink",
  3: "border-teal bg-teal text-white",
  4: "border-ink bg-marker text-ink",
};

/**
 * Nút chấm thẻ (Quên / Khó nhớ / Nhớ / Dễ). Nhãn 18px, dòng phụ 14px "ôn lại sau 10 phút",
 * số phím ở góc (14px) chỉ hiện khi có bàn phím (hover:hover và pointer:fine). Vùng bấm ≥64px.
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
  return (
    <button
      type="button"
      onClick={onClick}
      aria-keyshortcuts={String(rating)}
      className={`press relative flex min-h-[68px] flex-col items-center justify-center rounded-[20px] border-2 px-2 pt-3 pb-2 ${TONE[rating]}`}
    >
      <span
        aria-hidden="true"
        className="absolute top-1.5 left-2.5 hidden text-[14px] leading-none font-bold opacity-80 [@media(hover:hover)_and_(pointer:fine)]:block"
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
