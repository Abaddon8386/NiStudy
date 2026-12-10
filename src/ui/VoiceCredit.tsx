/** Credit giọng nhân vật dựng sẵn (điều khoản VOICEVOX): hiện dưới trình phát khi bài đang dùng file âm thanh. */
export function VoiceCredit({ credits, className }: { credits: string[]; className?: string }) {
  if (credits.length === 0) return null;
  return (
    <p data-testid="voice-credit" className={`text-[14px] leading-[1.4] text-ink-2 ${className ?? ""}`.trim()}>
      Giọng: <span lang="ja">{credits.join(", ")}</span>
    </p>
  );
}
