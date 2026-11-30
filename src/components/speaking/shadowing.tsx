"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { rubyToReading } from "@/ui/ruby-parse";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { EmptyState } from "@/ui/EmptyState";
import { Notice } from "@/ui/Notice";
import { Ruby } from "@/ui/Ruby";
import { speak, stopSpeaking, useJapaneseVoice } from "@/lib/speech";
import { SPEED_RATE, flattenSentences, pitchFor, speakerIndex, type ListeningSpeed } from "@/lib/learning/listening";
import { getReading, listReading, type ReadingListItem, type ReadingPassage } from "@/lib/learning/reading";
import { recordingKey } from "@/lib/recording/key";
import { useRecordingUserId } from "@/lib/recording/hooks";
import { FURIGANA_KEY, TRANSLATION_KEY, readFlag, writeFlag } from "../reading/flags";
import { RecordControls } from "./record-controls";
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
const SPEEDS: { value: ListeningSpeed; label: string }[] = [
  { value: "slow", label: `Chậm (${SPEED_RATE.slow})` },
  { value: "normal", label: `Thường (${SPEED_RATE.normal})` },
];

function Body({ passage, prev, next }: { passage: ReadingPassage; prev: ReadingListItem | null; next: ReadingListItem | null }) {
  const userId = useRecordingUserId();
  const { status, voice } = useJapaneseVoice();
  const noVoice = status === "no-voice" || status === "unsupported";
  const [showRuby, setShowRuby] = useState(() => readFlag(FURIGANA_KEY, true));
  const [showVi, setShowVi] = useState(() => readFlag(TRANSLATION_KEY, false));
  const [speed, setSpeed] = useState<ListeningSpeed>(readSpeed);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [done, setDone] = useState<number[]>([]);

  const { speakers } = passage;
  const lines = flattenSentences(passage.paragraphs);
  const line = lines[idx];
  const who = speakers[speakerIndex(speakers, line?.speaker)];
  const sample = line
    ? { text: rubyToReading(line.ruby || line.ja), pitch: pitchFor(speakers, line.speaker), rate: SPEED_RATE[speed] }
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
    speak(sample.text, voice, {
      pitch: sample.pitch,
      rate: sample.rate,
      onEnd: () => {
        ended = true;
        setPlaying(false);
      },
    });
    if (!ended) setPlaying(true);
  }

  function mark(on: boolean) {
    if (!userId) return;
    setDone(setPracticed(userId, passage.id, idx, on));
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
      <Button href="/noi" variant="ghost" className="-ml-4 mb-1 self-start">
        <span aria-hidden="true">←</span>
        Về danh sách
      </Button>
      <div className="mx-auto w-full lg:max-w-[760px]">
        <div className="rounded-[28px] bg-teal p-6 text-white lg:p-8">
          <p className="text-[14px] font-bold tracking-wide">
            Nói theo · {passage.level} · Bài {passage.sort}
          </p>
          <h1 className="mt-3 text-[32px] leading-[1.8] font-extrabold [overflow-wrap:anywhere] lg:text-[40px]">
            <Ruby text={passage.titleRuby || passage.titleJa} hide={!showRuby} />
          </h1>
          <p className="mt-2 text-[20px] leading-[1.35] font-semibold">{passage.title}</p>
        </div>

        <div role="group" aria-label="Tùy chọn hiển thị" className="mt-5 flex flex-wrap gap-3">
          <Button
            variant="secondary"
            aria-pressed={showRuby}
            onClick={() => {
              writeFlag(FURIGANA_KEY, !showRuby);
              setShowRuby(!showRuby);
            }}
          >
            Furigana: {showRuby ? "Bật" : "Tắt"}
          </Button>
          <Button
            variant="secondary"
            aria-pressed={showVi}
            onClick={() => {
              writeFlag(TRANSLATION_KEY, !showVi);
              setShowVi(!showVi);
            }}
          >
            Bản dịch: {showVi ? "Bật" : "Tắt"}
          </Button>
          {!noVoice ? (
            <div role="group" aria-label="Tốc độ mẫu" className="flex flex-wrap gap-2">
              {SPEEDS.map((o) => (
                <Button
                  key={o.value}
                  variant="secondary"
                  aria-pressed={speed === o.value}
                  className={speed === o.value ? "!bg-marker" : undefined}
                  onClick={() => {
                    writeSpeed(o.value);
                    setSpeed(o.value);
                  }}
                >
                  {o.label}
                </Button>
              ))}
            </div>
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
                disabled={status !== "ready"}
                onClick={listen}
              >
                <span aria-hidden="true">{playing ? "■" : "♪"}</span>
                {playing ? "Dừng mẫu" : "Nghe mẫu"}
              </Button>
            </div>
          )}

          <RecordControls
            key={`${passage.id}-${idx}-${userId ?? ""}`}
            recordKey={userId ? recordingKey(userId, "noi", passage.id, idx) : null}
            compare={sample}
            onSaved={() => mark(true)}
          />

          <Button variant="ghost" className="self-start" aria-pressed={isDone} disabled={!userId} onClick={() => mark(!isDone)}>
            <span aria-hidden="true">{isDone ? "✓" : "○"}</span>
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
