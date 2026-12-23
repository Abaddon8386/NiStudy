"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { rubyToReading } from "@/ui/ruby-parse";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { EmptyState } from "@/ui/EmptyState";
import { Notice } from "@/ui/Notice";
import { LessonHero } from "@/ui/LessonHero";
import { Ruby } from "@/ui/Ruby";
import { SpeedChips } from "@/ui/SpeedChips";
import { ToggleChip } from "@/ui/ToggleChip";
import { VoiceCredit } from "@/ui/VoiceCredit";
import { clipText, playClip, speak, stopSpeaking, useClipSet, useJapaneseVoice, useSpeakerVoices } from "@/lib/speech";
import { SPEED_RATE, flattenSentences, pitchFor, speakerIndex, type ListeningSpeed } from "@/lib/learning/listening";
import { getReading, listReading, type ReadingListItem, type ReadingPassage } from "@/lib/learning/reading";
import { recordingKey } from "@/lib/recording/key";
import { useCurrentUserId } from "@/components/auth/current-user";
import { FURIGANA_KEY, TRANSLATION_KEY, readFlag, writeFlag } from "../reading/flags";
import { RecordControls } from "./record-controls";
import { markSkillDoneNow } from "@/lib/learning/skill-day-now";
import { readPracticed, setPracticed } from "./practiced";

const wrap = "flex flex-col px-4 pt-4 pb-8 lg:px-10 lg:pt-10";
// Dùng chung khóa với /nghe.
const SPEED_KEY = "nihongo:listening-speed";

function readSpeed(): ListeningSpeed {
  try {
    return localStorage.getItem(SPEED_KEY) === "slow" ? "slow" : "normal";
  } catch {
    return "normal";
  }
}
function writeSpeed(v: ListeningSpeed) {
  try {
    localStorage.setItem(SPEED_KEY, v);
  } catch {
    /* chỉ đổi trong phiên */
  }
}
function Body({ passage, prev, next }: { passage: ReadingPassage; prev: ReadingListItem | null; next: ReadingListItem | null }) {
  const userId = useCurrentUserId();
  const { status } = useJapaneseVoice();
  const [showRuby, setShowRuby] = useState(() => readFlag(FURIGANA_KEY, true));
  const [showVi, setShowVi] = useState(() => readFlag(TRANSLATION_KEY, false));
  const [speed, setSpeed] = useState<ListeningSpeed>(readSpeed);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [done, setDone] = useState<number[]>([]);

  const { speakers } = passage;
  const lines = flattenSentences(passage.paragraphs);
  // Câu mẫu dùng giọng nhân vật dựng sẵn (dùng chung bộ clip của bài nghe cùng id); không có thì giọng máy.
  const { set: clips } = useClipSet(
    passage.id,
    lines.map((l) => clipText(l.ja, l.ruby)),
    speakers.map((s) => s.id),
  );
  const noVoice = !clips && (status === "no-voice" || status === "unsupported");
  const line = lines[idx];
  const who = speakers[speakerIndex(speakers, line?.speaker)];
  const voiceFor = useSpeakerVoices(speakers.map((s) => s.id));
  const lineVoice = voiceFor(who?.id);
  const sample = line
    ? {
        text: rubyToReading(line.ruby || line.ja),
        pitch: pitchFor(speakers, line.speaker),
        rate: SPEED_RATE[speed],
        voice: lineVoice,
        clipUrl: clips ? clips.url(idx) : null,
      }
    : null;

  useEffect(() => {
    if (!userId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDone(readPracticed(userId, passage.id));
  }, [userId, passage.id]);

  // Đổi câu hoặc rời trang thì dừng giọng mẫu.
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, [idx]);

  function listen() {
    if (!sample) return;
    if (playing) {
      stopSpeaking();
      return;
    }
    let ended = false;
    const onEnd = () => {
      ended = true;
      setPlaying(false);
    };
    if (sample.clipUrl) {
      playClip({ url: sample.clipUrl, fallback: { text: sample.text, pitch: sample.pitch, rate: sample.rate, voice: sample.voice } }, sample.rate, onEnd);
    } else {
      speak(sample.text, sample.voice, { pitch: sample.pitch, rate: sample.rate, onEnd });
    }
    if (!ended) setPlaying(true);
  }

  function mark(on: boolean) {
    if (!userId) return;
    setDone(setPracticed(userId, passage.id, idx, on));
    if (on) markSkillDoneNow(userId, "noi");
  }
  const isDone = done.includes(idx);
  const go = (n: number) => {
    setPlaying(false);
    setIdx(Math.max(0, Math.min(lines.length - 1, n)));
  };

  if (!line) {
    return (
      <main id="noi-dung" tabIndex={-1} className={wrap}>
        <h1 className="sr-only">Nói theo</h1>
        <EmptyState title="Bài này chưa có câu thoại" action={<Button href="/noi">Về danh sách</Button>} />
      </main>
    );
  }

  return (
    <main id="noi-dung" tabIndex={-1} className={wrap}>
      <div className="mx-auto w-full lg:max-w-[760px]">
        <Button href="/noi" variant="ghost" className="-ml-4 mb-1 self-start">
          <span aria-hidden="true">←</span>
          Về danh sách
        </Button>
        <LessonHero
          skill="noi"
          ruby
          eyebrow={`Nói theo · ${passage.level} · Bài ${passage.sort}`}
          title={<Ruby text={passage.titleRuby || passage.titleJa} hide={!showRuby} />}
          subtitle={passage.title}
        />

        <div role="group" aria-label="Tùy chọn hiển thị" className="mt-5 flex flex-wrap items-center gap-3">
          <ToggleChip
            label="Furigana"
            pressed={showRuby}
            onToggle={() => {
              writeFlag(FURIGANA_KEY, !showRuby);
              setShowRuby(!showRuby);
            }}
          />
          <ToggleChip
            label="Bản dịch"
            pressed={showVi}
            onToggle={() => {
              writeFlag(TRANSLATION_KEY, !showVi);
              setShowVi(!showVi);
            }}
          />
          {!noVoice ? (
            <SpeedChips
              label="Tốc độ mẫu"
              value={speed}
              onChange={(v) => {
                writeSpeed(v);
                setSpeed(v);
              }}
            />
          ) : null}
        </div>

        <nav aria-label="Chọn câu" className="mt-5">
          <ol className="m-0 flex list-none flex-wrap gap-2 p-0">
            {lines.map((_, i) => {
              const d = done.includes(i);
              return (
                <li key={i}>
                  <button
                    type="button"
                    aria-current={i === idx ? "step" : undefined}
                    aria-label={`Câu ${i + 1}${d ? ", đã luyện" : ""}`}
                    onClick={() => go(i)}
                    className={`press inline-flex size-11 items-center justify-center rounded-full border-2 border-ink text-base font-bold ${
                      i === idx ? "bg-ink text-paper" : d ? "bg-marker text-ink" : "bg-paper text-ink hover:bg-sand"
                    }`}
                  >
                    {d && i !== idx ? "✓" : i + 1}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <Card tone="sand" className="mt-5 flex flex-col gap-4 lg:p-6" data-testid="line-card">
          <p className="text-[14px] leading-[1.4] font-bold text-ink-2" data-testid="line-meta">
            Câu {idx + 1}/{lines.length}
            {who ? (
              <>
                {" · "}
                <span lang="ja">{who.name}</span>
                {` · ${who.name_vi}`}
              </>
            ) : null}
          </p>
          <p lang="ja" className="font-jp text-[28px] leading-[2.1] [overflow-wrap:anywhere]">
            <Ruby text={line.ruby || line.ja} hide={!showRuby} />
          </p>
          {showVi ? <p className="text-base text-ink-2">{line.vi}</p> : null}

          {noVoice ? (
            <Notice tone="warn">
              Thiết bị chưa có giọng tiếng Nhật nên chưa nghe mẫu được. Bạn vẫn đọc câu và ghi âm nói theo được.
            </Notice>
          ) : (
            <div>
              <Button
                variant="secondary"
                aria-pressed={playing}
                data-playing={playing ? "true" : "false"}
                disabled={!clips && status !== "ready"}
                onClick={listen}
              >
                <span aria-hidden="true">{playing ? "■" : "♪"}</span>
                {playing ? "Dừng mẫu" : "Nghe mẫu"}
              </Button>
              {clips ? <VoiceCredit credits={clips.credits} className="mt-2" /> : null}
            </div>
          )}

          <RecordControls
            key={`${passage.id}-${idx}-${userId ?? ""}`}
            recordKey={userId ? recordingKey(userId, "noi", passage.id, idx) : null}
            compare={sample}
            onSaved={() => mark(true)}
          />

          <Button variant="ghost" className="-ml-4 self-start" disabled={!userId} onClick={() => mark(!isDone)}>
            <span
              aria-hidden="true"
              className={`inline-flex size-5 items-center justify-center rounded-full border-2 border-current text-[12px] leading-none font-bold ${isDone ? "bg-ink text-paper" : ""}`}
            >
              {isDone ? "✓" : ""}
            </span>
            {isDone ? "Đã luyện câu này" : "Đánh dấu đã luyện"}
          </Button>
        </Card>

        <div className="mt-5 flex items-center justify-between gap-3">
          <Button variant="secondary" disabled={idx === 0} onClick={() => go(idx - 1)}>
            <span aria-hidden="true">←</span>
            Câu trước
          </Button>
          <Button variant="primary" disabled={idx === lines.length - 1} onClick={() => go(idx + 1)}>
            Câu sau
            <span aria-hidden="true">→</span>
          </Button>
        </div>

        <nav aria-label="Chuyển bài" className="mt-10 flex flex-wrap items-center justify-between gap-3">
          {prev ? (
            <Button href={`/noi/${encodeURIComponent(prev.id)}`} variant="secondary">
              <span aria-hidden="true">←</span>
              Bài trước
            </Button>
          ) : (
            <span />
          )}
          <Button href="/noi" variant="ghost">
            Về danh sách
          </Button>
          {next ? (
            <Button href={`/noi/${encodeURIComponent(next.id)}`} variant="primary">
              Bài sau
              <span aria-hidden="true">→</span>
            </Button>
          ) : (
            <span />
          )}
        </nav>
      </div>
    </main>
  );
}

interface Loaded {
  passage: ReadingPassage | null;
  prev: ReadingListItem | null;
  next: ReadingListItem | null;
}

/** `/noi/[id]`: nói theo từng câu của một bài nghe hội thoại. */
export function Shadowing({ id }: { id: string }) {
  const router = useRouter();
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);

  function load() {
    setFailed(false);
    setData(null);
    getReading(id)
      .then(async (passage) => {
        if (!passage) return { passage: null, prev: null, next: null };
        if (passage.kind !== "listening") {
          // Bài đọc không có hội thoại để nói theo.
          router.replace(`/doc/${encodeURIComponent(passage.id)}`);
          return null;
        }
        const list = await listReading(passage.level, "listening").catch(() => [] as ReadingListItem[]);
        const i = list.findIndex((p) => p.id === passage.id);
        return { passage, prev: list[i - 1] ?? null, next: i >= 0 ? (list[i + 1] ?? null) : null };
      })
      .then((d) => {
        if (d) setData(d);
      })
      .catch(() => setFailed(true));
  }
  useEffect(() => {
    // Tải nội dung khi vào trang hoặc đổi bài.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (failed) {
    return (
      <main id="noi-dung" tabIndex={-1} className={wrap}>
        <h1 className="sr-only">Nói theo</h1>
        <Notice tone="error">Chưa tải được bài.</Notice>
        <div className="mt-3 flex gap-3">
          <Button onClick={load}>Thử lại</Button>
          <Button href="/noi" variant="ghost">
            Về danh sách
          </Button>
        </div>
      </main>
    );
  }
  if (data === null) {
    return (
      <main id="noi-dung" tabIndex={-1} className={wrap} aria-busy="true">
        <h1 className="sr-only">Nói theo</h1>
        <p role="status" className="text-center text-base text-ink-2">
          Đang tải…
        </p>
      </main>
    );
  }
  if (!data.passage) {
    return (
      <main id="noi-dung" tabIndex={-1} className={wrap}>
        <h1 className="sr-only">Nói theo</h1>
        <EmptyState
          title="Không tìm thấy bài này"
          body="Bài có thể chưa được duyệt hoặc đường dẫn không đúng."
          action={<Button href="/noi">Về danh sách</Button>}
        />
      </main>
    );
  }
  return <Body key={data.passage.id} passage={data.passage} prev={data.prev} next={data.next} />;
}
