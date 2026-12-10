import "./celebrate.css";

/**
 * Dấu triện chữ nhật viết dọc (vd. がんばれ "cố lên"), đỏ son trên giấy. Trang trí (aria-hidden): nơi dùng
 * tự viết câu tiếng Việt tương ứng. `stamp`: đóng dấu một lần khi hiện (lớp `stamp-in`, reduced-motion tắt).
 */
export function Hanko({ text, stamp = false, className }: { text: string; stamp?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" lang="ja" className={`hanko font-kanji font-semibold ${stamp ? "stamp-in" : ""} ${className ?? ""}`.trim()}>
      {text}
    </span>
  );
}
