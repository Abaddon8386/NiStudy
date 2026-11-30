import type { CSSProperties, ReactNode } from "react";
import { parseRuby } from "@/ui/ruby-parse";

/**
 * Câu tiếng Nhật `漢字[かな]` thành <ruby> với furigana nhỏ. Hàm thuần, dùng được ở server.
 * Mỗi chữ (hoặc cụm chữ Hán có furigana) nằm trong `.ch` với `--i` là thứ tự, để chuyển động trang giới thiệu
 * cho chữ trồi lần lượt; mỗi từ (tách bằng dấu cách) nằm trong `.w` không ngắt dòng giữa chừng.
 */
export function JaRuby({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let word: ReactNode[] = [];
  let i = 0;
  const flush = () => {
    if (word.length) parts.push(<span key={`w${parts.length}`} className="w">{word}</span>);
    word = [];
  };
  const style = (n: number) => ({ "--i": n }) as CSSProperties;
  for (const s of parseRuby(text)) {
    if ("text" in s) {
      for (const c of s.text) {
        if (c === " ") {
          flush();
          parts.push(" ");
        } else {
          word.push(
            <span key={`c${i}`} className="ch" style={style(i)}>
              {c}
            </span>,
          );
          i++;
        }
      }
    } else {
      word.push(
        <span key={`c${i}`} className="ch" style={style(i)}>
          <ruby>
            {s.base}
            <rp>(</rp>
            <rt>{s.rt}</rt>
            <rp>)</rp>
          </ruby>
        </span>,
      );
      i += s.base.length;
    }
  }
  flush();
  return <>{parts}</>;
}
