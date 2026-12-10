import { rubyToReading } from "@/ui/ruby-parse";
import type { ClipItem, SpeakItem } from "@/lib/speech";
import type { ReadingSentence, ReadingSpeaker } from "./reading";

/** Cao độ theo thứ tự người nói trong `speakers` (đặc tả F mục 4): người 1, 2, 3. */
export const SPEAKER_PITCH = [1.0, 1.3, 0.8] as const;

export type ListeningSpeed = "slow" | "normal";
export const SPEED_RATE: Record<ListeningSpeed, number> = { slow: 0.75, normal: 0.95 };

/** Vị trí người nói trong danh sách; id lạ hoặc thiếu thì coi là người đầu tiên. */
export function speakerIndex(speakers: Pick<ReadingSpeaker, "id">[], id: string | undefined): number {
  const i = speakers.findIndex((s) => s.id === id);
  return i < 0 ? 0 : i;
}

export function pitchFor(speakers: Pick<ReadingSpeaker, "id">[], id: string | undefined): number {
  return SPEAKER_PITCH[speakerIndex(speakers, id)] ?? SPEAKER_PITCH[0];
}

/** Câu của mọi đoạn nối thành một dãy (chỉ số trong dãy dùng để tô câu đang phát). */
export function flattenSentences(paragraphs: ReadingSentence[][]): ReadingSentence[] {
  return paragraphs.flat();
}

/** Dãy câu để `speakSequence` phát: đọc bằng kana (bỏ ruby), cao độ theo người nói. */
export function buildSequence(
  sentences: ReadingSentence[],
  speakers: Pick<ReadingSpeaker, "id">[],
  speed: ListeningSpeed,
  /** Giọng theo nhân vật (xem `useSpeakerVoices`); bỏ trống thì mọi câu dùng giọng của `speakSequence`. */
  voiceFor?: (speakerId: string | undefined) => SpeechSynthesisVoice | null,
): SpeakItem[] {
  return sentences.map((s) => {
    const item: SpeakItem = {
      text: rubyToReading(s.ruby || s.ja),
      pitch: pitchFor(speakers, s.speaker),
      rate: SPEED_RATE[speed],
    };
    if (voiceFor) item.voice = voiceFor(speakers[speakerIndex(speakers, s.speaker)]?.id);
    return item;
  });
}

/**
 * Dãy câu cho `playClipSequence`: mỗi câu có file dựng sẵn (nếu bài có bộ clip) và cách đọc dự phòng bằng giọng máy
 * (đúng như `buildSequence`). `clipFor(i)` trả đường dẫn file của câu thứ i hoặc null.
 */
export function buildClipSequence(
  sentences: ReadingSentence[],
  speakers: Pick<ReadingSpeaker, "id">[],
  speed: ListeningSpeed,
  voiceFor: ((speakerId: string | undefined) => SpeechSynthesisVoice | null) | undefined,
  clipFor: ((index: number) => string | null) | undefined,
): ClipItem[] {
  return buildSequence(sentences, speakers, speed, voiceFor).map((fallback, i) => ({ url: clipFor ? clipFor(i) : null, fallback }));
}
