"use client";

import { useEffect, useRef, useState } from "react";
import { LISTEN_MAX_PLAYS } from "@/lib/mock-test";
import { buildClipSequence, flattenSentences } from "@/lib/learning/listening";
import type { ReadingPassage } from "@/lib/learning/reading";
import { clipText, playClipSequence, stopSpeaking, useClipSet, useJapaneseVoice, useSpeakerVoices } from "@/lib/speech";
import { VoiceCredit } from "@/ui/VoiceCredit";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Notice } from "@/ui/Notice";

/**
 * Bài nghe trong thi thử: chỉ có nút phát (tối đa 2 lần mỗi bài), KHÔNG hiện lời thoại.
 * Dừng giữa chừng vẫn tính là đã dùng lượt, như thi thật.
 */
export function ListeningPlayer({
  passage,
  index,
  used,
  onPlay,
}: {
  passage: ReadingPassage;
  /** Số thứ tự bài trong phần (từ 1). */
  index: number;
  used: number;
  onPlay: () => void;
}) {
  const { status } = useJapaneseVoice();
  const sentences = flattenSentences(passage.paragraphs);
  const { set: clips } = useClipSet(
    passage.id,
    sentences.map((s) => clipText(s.ja, s.ruby)),
    passage.speakers.map((s) => s.id),
  );
  const noVoice = !clips && (status === "no-voice" || status === "unsupported");
  const [playing, setPlaying] = useState(false);
  const alive = useRef(true);
  const playingRef = useRef(false);
  const left = Math.max(0, LISTEN_MAX_PLAYS - used);
  const voiceFor = useSpeakerVoices(passage.speakers.map((s) => s.id));

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // Rời phần thi khi đang phát thì dừng.
      if (playingRef.current) stopSpeaking();
    };
  }, []);

  function toggle() {
    if (playing) {
      stopSpeaking();
      return;
    }
    if (left <= 0) return;
    let ended = false;
    onPlay();
    playClipSequence(buildClipSequence(sentences, passage.speakers, "normal", voiceFor, clips ? (i) => clips.url(i) : undefined), undefined, {
      onEnd: () => {
        ended = true;
        playingRef.current = false;
        if (alive.current) setPlaying(false);
      },
    });
    if (!ended && alive.current) {
      playingRef.current = true;
      setPlaying(true);
    }
  }

  return (
    <Card tone="sand" className="flex flex-col gap-3" data-testid="mock-listening">
      <h3 className="text-[20px] leading-[1.25] font-bold">Bài nghe {index}</h3>
      {noVoice ? (
        <Notice tone="warn">
          Thiết bị chưa có giọng tiếng Nhật nên chưa phát được bài này. Hãy thêm giọng ja-JP trong cài đặt giọng nói của hệ
          điều hành rồi tải lại trang (bài làm được giữ), hoặc bỏ qua phần Nghe.
        </Notice>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              aria-pressed={playing}
              data-playing={playing ? "true" : "false"}
              disabled={(!clips && status !== "ready") || (!playing && left <= 0)}
              onClick={toggle}
            >
              <span aria-hidden="true">{playing ? "■" : "▶"}</span>
              {playing ? "Dừng" : left <= 0 ? "Hết lượt nghe" : "Phát hội thoại"}
            </Button>
            <p className="text-base" data-testid="plays-left">
              Còn {left}/{LISTEN_MAX_PLAYS} lần nghe
            </p>
          </div>
          <p className="text-base text-ink-2">Lời thoại chỉ hiện sau khi nộp bài.</p>
          {clips ? <VoiceCredit credits={clips.credits} /> : null}
        </>
      )}
    </Card>
  );
}
