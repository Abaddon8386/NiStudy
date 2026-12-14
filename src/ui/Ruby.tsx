import type { ReactNode } from "react";
import { splitPhrases, type PhraseItem, type Piece } from "./ruby-phrases";

function renderPiece(p: Piece, i: number, hide: boolean, slot: ReactNode) {
  if (p.kind === "text") return <span key={i}>{p.text}</span>;
  if (p.kind === "slot") return <span key={i}>{slot}</span>;
  if (hide) return <span key={i}>{p.base + p.trail}</span>;
  const ruby = (
    <ruby>
      {p.base}
      <rp>(</rp>
      <rt>{p.rt}</rt>
      <rp>)</rp>
    </ruby>
  );
  return p.trail ? (
    <span key={i} className="whitespace-nowrap">
      {ruby}
      {p.trail}
    </span>
  ) : (
    <span key={i}>{ruby}</span>
  );
}

/**
 * Hiển thị chuỗi `漢字[かな]` thành <ruby>. `hide`: ẩn furigana (chỉ còn chữ gốc).
 * Ngoặc lỗi được hiện nguyên văn. Luôn lang="ja".
 * Ngắt dòng: mỗi cụm (giữa hai khoảng trắng) là `.jp-phrase` (không gãy giữa cụm, trừ khi dài hơn cả dòng);
 * quy tắc dùng chung nằm ở `src/ui/ruby-phrases.ts` và `.jp-phrase`/`.jp-ruby` trong globals.css.
 * `items`: danh sách cụm dựng sẵn (câu có chỗ trống, kèm `slot`); khi có thì bỏ qua `text`.
 */
export function Ruby({
  text,
  items,
  slot,
  hide = false,
  className,
}: {
  text?: string;
  items?: PhraseItem[];
  slot?: ReactNode;
  hide?: boolean;
  className?: string;
}) {
  const list = items ?? splitPhrases(text ?? "");
  return (
    <span lang="ja" className={`font-jp jp-ruby ${className ?? ""}`.trim()}>
      {list.map((it, i) =>
        it.kind === "space" ? (
          <span key={i}>{it.text}</span>
        ) : (
          <span key={i} className="jp-phrase">
            {it.pieces.map((p, j) => renderPiece(p, j, hide, slot))}
          </span>
        ),
      )}
    </span>
  );
}
