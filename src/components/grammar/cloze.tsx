import { Mark } from "@/ui/Mark";
import { Ruby } from "@/ui/Ruby";
import { joinWithSlot, splitPhrases } from "@/ui/ruby-phrases";
import { splitCloze } from "./pick-exercise";

/**
 * Câu điền chỗ trống. Không có `fill`: chỗ trống là ô gạch chân nổi bật.
 * Có `fill`: điền đáp án và bôi vàng (mặt sau thẻ, kết quả bài tập).
 */
export function Cloze({
  prompt,
  fill,
  fillMarkup,
  hideRuby = false,
  className,
}: {
  prompt: string;
  fill?: string;
  /** Markup furigana của chữ điền (`学生[がくせい]`); thiếu thì hiện `fill` trơn. */
  fillMarkup?: string;
  hideRuby?: boolean;
  className?: string;
}) {
  const parts = splitCloze(prompt);
  if (!parts) {
    return <Ruby text={prompt} hide={hideRuby} className={className} />;
  }
  const blank =
    fill !== undefined ? (
      <span className="mx-2 inline-block">{fillMarkup ? (
          <span className="ui-mark" data-solid="">
            <Ruby text={fillMarkup} hide={hideRuby} />
          </span>
        ) : (
          <Mark solid>{fill}</Mark>
        )}</span>
    ) : (
      <span className="mx-1 inline-block h-[1.1em] min-w-[3.2em] translate-y-[0.2em] rounded-md border-b-4 border-ink bg-marker/50 align-baseline">
        <span lang="vi" className="sr-only">
          chỗ trống
        </span>
      </span>
    );
  // Ô trống dính với chữ liền kề: "せん＿＿せい" không gãy dòng ở hai bên ô trống.
  return (
    <Ruby
      items={joinWithSlot(splitPhrases(parts.before), splitPhrases(parts.after))}
      slot={blank}
      hide={hideRuby}
      className={className}
    />
  );
}
