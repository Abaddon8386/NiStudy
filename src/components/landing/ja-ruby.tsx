import { parseRuby } from "@/ui/ruby-parse";

/** Câu tiếng Nhật `漢字[かな]` thành <ruby> với furigana nhỏ. Hàm thuần, dùng được ở server. */
export function JaRuby({ text }: { text: string }) {
  return (
    <>
      {parseRuby(text).map((s, i) =>
        "text" in s ? (
          <span key={i}>{s.text}</span>
        ) : (
          <ruby key={i}>
            {s.base}
            <rp>(</rp>
            <rt>{s.rt}</rt>
            <rp>)</rp>
          </ruby>
        ),
      )}
    </>
  );
}
