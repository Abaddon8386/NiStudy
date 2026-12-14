import cast from "@/lib/speech/voicevox-cast.json";

const ROMAJI: Record<string, string> = Object.fromEntries(
  Object.values(cast.voices).map((v) => [`VOICEVOX:${v.credit}`, v.romaji]),
);

/**
 * Credit giọng nhân vật dựng sẵn: hiện dưới trình phát khi bài đang dùng file âm thanh.
 * Điều khoản VOICEVOX yêu cầu ghi nguyên văn "VOICEVOX:<tên nhân vật>" nên giữ dạng đó; mỗi cụm không gãy giữa tên
 * (nowrap), cách nhau bằng dấu chấm giữa, tên đọc bằng romaji nằm ở `title`.
 */
export function VoiceCredit({ credits, className }: { credits: string[]; className?: string }) {
  if (credits.length === 0) return null;
  return (
    <p data-testid="voice-credit" className={`text-[14px] leading-[1.4] text-ink-2 ${className ?? ""}`.trim()}>
      Giọng:{" "}
      {credits.map((c, i) => (
        <span key={c}>
          {i > 0 ? " · " : null}
          <span lang="ja" title={ROMAJI[c]} className="whitespace-nowrap">
            {c}
          </span>
        </span>
      ))}
    </p>
  );
}
