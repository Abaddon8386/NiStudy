import type { CSSProperties } from "react";
import { bigKanjiSize, type BigKanjiVariant } from "./big-kanji-size";

/**
 * Chữ Nhật cỡ lớn. `kanji`: dùng Klee One (kanji); không thì Noto Sans JP (từ vựng, kana).
 * Cỡ co theo độ dài (big-kanji-size.ts), máy tính (≥1024px) lớn hơn 1,25 lần; chữ dài tự xuống dòng.
 *
 * `draw`: thêm lớp SVG trang trí (aria-hidden, nằm cạnh chữ thật) để "tự vẽ nét": viền chữ chạy bằng
 * stroke-dashoffset rồi chữ thật hiện bằng clip-path. CSS điều khiển và quyết định khi nào chạy
 * (xem `src/components/review/review-v3.css`); không có CSS đó thì lớp SVG ẩn, chữ thật hiện bình thường.
 * Chỉ dùng cho chữ ngắn (một kanji): lớp SVG không xuống dòng.
 */
export function BigKanji({
  text,
  variant = "front",
  kanji = false,
  draw = false,
  className,
  testId,
}: {
  text: string;
  variant?: BigKanjiVariant;
  kanji?: boolean;
  draw?: boolean;
  className?: string;
  testId?: string;
}) {
  const style = { "--k": bigKanjiSize(text, variant) } as CSSProperties;
  const p = (
    <p
      lang="ja"
      data-testid={testId}
      style={style}
      className={`text-[length:calc(var(--k)*1px)] leading-none [overflow-wrap:anywhere] lg:text-[length:calc(var(--k)*1.25px)] ${
        kanji ? "font-kanji font-semibold" : "font-jp font-medium"
      } ${draw ? "bk-draw-fill" : ""} ${className ?? ""}`}
    >
      {text}
    </p>
  );
  if (!draw) return p;
  return (
    <div className="bk-draw relative inline-block" style={style}>
      {p}
      <svg aria-hidden="true" focusable="false" className="bk-draw-svg" width="100%" height="100%">
        <text
          x="50%"
          y="50%"
          textAnchor="middle"
          dominantBaseline="central"
          lang="ja"
          className={`text-[length:calc(var(--k)*1px)] lg:text-[length:calc(var(--k)*1.25px)] ${kanji ? "font-kanji font-semibold" : "font-jp font-medium"}`}
        >
          {text}
        </text>
      </svg>
    </div>
  );
}
