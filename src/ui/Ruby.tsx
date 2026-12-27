import type { ReactNode } from "react";
import { leadBefore, splitPhrases, type PhraseItem, type Piece } from "./ruby-phrases";

export interface LookupTarget {
  base: string;
  rt: string;
  /** Chữ kana đứng ngay sau cụm trong câu (okurigana, ví dụ "ます"); rỗng nếu không có. */
  trail: string;
  /** Chữ thuần đứng trước cụm trong cùng câu (tối đa 8 ký tự cuối), để nhận từ ghép như 食べ物 khi chạm 物. */
  lead: string;
  /** Phần tử đã bấm; trả focus về đây khi đóng bảng tra. */
  el: HTMLElement;
}

function renderPiece(p: Piece, i: number, hide: boolean, slot: ReactNode, onLookup?: (t: LookupTarget) => void, next?: Piece, lead = "") {
  if (p.kind === "text") return <span key={i}>{p.text}</span>;
  if (p.kind === "slot") return <span key={i}>{slot}</span>;
  const open = (el: HTMLElement) => onLookup?.({ base: p.base, rt: p.rt, trail: next?.kind === "text" ? next.text : "", lead, el });
  // Có onLookup: cụm là phần tử bấm được (span role="button" để không đổi bố cục dòng chữ và không lồng <button>).
  const wrap = (inner: ReactNode) =>
    onLookup ? (
      <span
        role="button"
        // -1 mặc định: nhóm cha (use-roving-ruby) đặt đúng một cụm tabindex=0 cho cả bài.
        tabIndex={-1}
        aria-haspopup="dialog"
        className="ruby-hit"
        onClick={(e) => {
          e.stopPropagation();
          open(e.currentTarget);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            open(e.currentTarget);
          }
        }}
      >
        {inner}
      </span>
    ) : (
      inner
    );
  if (hide) {
    return onLookup ? (
      <span key={i} className="whitespace-nowrap">
        {wrap(p.base)}
        {p.trail}
      </span>
    ) : (
      <span key={i}>{p.base + p.trail}</span>
    );
  }
  const ruby = wrap(
    <ruby>
      {p.base}
      <rp>(</rp>
      <rt>{p.rt}</rt>
      <rp>)</rp>
    </ruby>,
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
  onLookup,
}: {
  text?: string;
  items?: PhraseItem[];
  slot?: ReactNode;
  hide?: boolean;
  className?: string;
  /** Có thì mỗi cụm furigana là nút bấm để tra từ (chỉ bài đọc và lời thoại bài nghe). */
  onLookup?: (t: LookupTarget) => void;
}) {
  const list = items ?? splitPhrases(text ?? "");
  return (
    <span lang="ja" className={`font-jp jp-ruby ${className ?? ""}`.trim()}>
      {list.map((it, i) =>
        it.kind === "space" ? (
          <span key={i}>{it.text}</span>
        ) : (
          <span key={i} className="jp-phrase">
            {it.pieces.map((p, j) => renderPiece(p, j, hide, slot, onLookup, it.pieces[j + 1], onLookup ? leadBefore(it.pieces, j) : ""))}
          </span>
        ),
      )}
    </span>
  );
}
