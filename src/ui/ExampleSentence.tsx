import { Ruby } from "./Ruby";
import { rubyToReading } from "./ruby-parse";
import { SpeakButton } from "./SpeakButton";

/** Câu ví dụ: furigana + nút phát âm + bản dịch (dùng ở bảng tra và trang Đã lưu). */
export function ExampleSentence({ ja, vi, testId, className = "" }: { ja: string; vi?: string | null; testId?: string; className?: string }) {
  return (
    <div data-testid={testId} className={className}>
      <div className="flex items-start gap-2">
        <span lang="ja" className="font-jp min-w-0 flex-1 text-[18px] leading-[1.9] [overflow-wrap:anywhere]">
          <Ruby text={ja} />
        </span>
        <SpeakButton text={rubyToReading(ja)} label="câu ví dụ" />
      </div>
      {vi ? <p className="m-0 mt-1 text-[14px] leading-[1.5] text-ink-2">{vi}</p> : null}
    </div>
  );
}
