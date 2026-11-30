"use client";

import { useEffect, useRef, useState } from "react";
import { rubyToReading } from "@/ui/ruby-parse";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Notice } from "@/ui/Notice";
import { Ruby } from "@/ui/Ruby";
import { SectionTitle } from "@/ui/SectionTitle";
import { SpeakButton } from "@/ui/SpeakButton";
import { speakSequence, stopSpeaking, useJapaneseVoice } from "@/lib/speech";
import {
  SPEED_RATE,
  buildSequence,
  flattenSentences,
  pitchFor,
  speakerIndex,
  type ListeningSpeed,
} from "@/lib/learning/listening";
import type { ReadingListItem, ReadingPassage } from "@/lib/learning/reading";
import { FURIGANA_KEY, TRANSLATION_KEY, readFlag, writeFlag } from "../reading/flags";
import { Questions } from "../reading/questions";

const wrap = "flex flex-col px-4 pt-4 pb-8 lg:px-10 lg:pt-10";
const TRANSCRIPT_KEY = "nihongo:listening-transcript";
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

export function ListeningBody({
  passage,
  prev,
  next,
}: {
  passage: ReadingPassage;
  prev: ReadingListItem | null;
  next: ReadingListItem | null;
}) {
  const { status, voice } = useJapaneseVoice();
  const noVoice = status === "no-voice" || status === "unsupported";
  const [showRuby, setShowRuby] = useState(() => readFlag(FURIGANA_KEY, true));
  const [showVi, setShowVi] = useState(() => readFlag(TRANSLATION_KEY, false));
  const [transcriptPref, setTranscriptPref] = useState(() => readFlag(TRANSCRIPT_KEY, false));
  // Sau khi nộp bài lời thoại tự mở, nhưng không đổi lựa chọn đã nhớ.
  const [opened, setOpened] = useState(false);
  const [speed, setSpeed] = useState<ListeningSpeed>(readSpeed);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(-1);
  const alive = useRef(true);
  const playingRef = useRef(false);

  const { speakers } = passage;
  const sentences = flattenSentences(passage.paragraphs);
  const transcriptShown = noVoice || transcriptPref || opened;
  const rate = SPEED_RATE[speed];

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // Rời trang khi đang phát thì dừng.
      if (playingRef.current) stopSpeaking();
    };
  }, []);

  // Câu đang phát luôn nằm trong khung nhìn khi lời thoại hiện.
  useEffect(() => {
    if (current < 0 || !transcriptShown) return;
    const el = document.getElementById(`ls-${current}`);
    if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest" });
  }, [current, transcriptShown]);

  function togglePlay() {
    if (playing) {
      stopSpeaking();
      return;
    }
    let ended = false;
    speakSequence(buildSequence(sentences, speakers, speed), voice, {
      onItem: (i) => {
        if (alive.current) setCurrent(i);
      },
      onEnd: () => {
        ended = true;
        playingRef.current = false;
        if (alive.current) {
          setPlaying(false);
          setCurrent(-1);
        }
      },
    });
    if (!ended && alive.current) {
      playingRef.current = true;
      setPlaying(true);
    }
  }

  const speaking = current >= 0 ? speakers[speakerIndex(speakers, sentences[current]?.speaker)] : undefined;

  return (
    <main id="noi-dung" tabIndex={-1} className={wrap}>
      <Button href="/nghe" variant="ghost" className="-ml-4 mb-1 self-start">
        <span aria-hidden="true">←</span>
        Về danh sách
      </Button>
      <div className="mx-auto w-full lg:max-w-[760px]">
        <div className="rounded-[28px] bg-teal p-6 text-white lg:p-8">
          <p className="text-[14px] font-bold tracking-wide">
            {passage.level} · Bài {passage.sort} · {passage.topic}
          </p>
          <h1 className="mt-3 text-[32px] leading-[1.8] font-extrabold [overflow-wrap:anywhere] lg:text-[40px]">
            <Ruby text={passage.titleRuby || passage.titleJa} hide={!showRuby} />
          </h1>
          <p className="mt-2 text-[20px] leading-[1.35] font-semibold">{passage.title}</p>
        </div>

        {passage.sceneVi ? (
          <p className="mt-5 text-base">
            <span className="font-bold">Bối cảnh: </span>
            {passage.sceneVi}
          </p>
        ) : null}
        {speakers.length > 0 ? (
          <ul aria-label="Người nói" className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0">
            {speakers.map((s) => (
              <li key={s.id} className="rounded-full bg-sand px-4 py-2 text-base lg:bg-paper lg:outline-2 lg:outline-hair">
                <span lang="ja" className="font-jp font-bold">
                  {s.name}
                </span>
                <span className="text-ink-2"> · {s.name_vi}</span>
              </li>
            ))}
          </ul>
        ) : null}

        {noVoice ? (
          <div className="mt-5">
            <Notice tone="warn">
              Thiết bị chưa có giọng tiếng Nhật nên chưa phát được hội thoại. Hãy thêm giọng ja-JP trong cài đặt giọng nói
              của hệ điều hành (Windows: Thời gian và ngôn ngữ, Giọng nói; Android hoặc iOS: Trợ năng, Nội dung đọc), rồi
              tải lại trang. Trong lúc đó bạn vẫn đọc lời thoại bên dưới và trả lời câu hỏi.
            </Notice>
          </div>
        ) : (
          <Card tone="sand" className="mt-5 flex flex-col gap-4 lg:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                aria-pressed={playing}
                data-playing={playing ? "true" : "false"}
                disabled={status !== "ready"}
                onClick={togglePlay}
              >
                <span aria-hidden="true">{playing ? "■" : "▶"}</span>
                {playing ? "Dừng" : "Phát hội thoại"}
              </Button>
              <div role="group" aria-label="Tốc độ phát" className="flex flex-wrap gap-2">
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
            </div>
            <p role="status" className="min-h-7 text-base">
              {speaking ? (
                <>
                  Đang nói:{" "}
                  <span lang="ja" className="font-jp font-bold">
                    {speaking.name}
                  </span>{" "}
                  <span className="text-ink-2">({speaking.name_vi})</span>
                </>
              ) : status === "checking" ? (
                <span className="text-ink-2">Đang kiểm tra giọng tiếng Nhật…</span>
              ) : null}
            </p>
          </Card>
        )}

        <div role="group" aria-label="Tùy chọn hiển thị" className="mt-5 flex flex-wrap gap-3">
          {!noVoice ? (
            <Button
              variant="secondary"
              aria-expanded={transcriptShown}
              aria-controls="ls-transcript"
              onClick={() => {
                // Đã tự mở sau khi nộp thì bấm là ẩn hẳn.
                const nextShown = !transcriptShown;
                writeFlag(TRANSCRIPT_KEY, nextShown);
                setTranscriptPref(nextShown);
                setOpened(false);
              }}
            >
              {transcriptShown ? "Ẩn lời thoại" : "Hiện lời thoại"}
            </Button>
          ) : null}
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
        </div>

        <section id="ls-transcript" aria-label="Lời thoại" hidden={!transcriptShown} className="mt-6">
          {transcriptShown
            ? passage.paragraphs.map((para, pi) => {
                const offset = passage.paragraphs.slice(0, pi).reduce((n, p) => n + p.length, 0);
                return (
                  <div key={pi} className={`flex flex-col gap-3 ${pi > 0 ? "mt-6" : ""}`}>
                    {para.map((s, si) => {
                      const idx = offset + si;
                      const who = speakerIndex(speakers, s.speaker);
                      const right = who === 1;
                      const isCur = idx === current;
                      const tone = isCur
                        ? "bg-marker"
                        : right
                          ? "bg-paper outline-2 outline-ink"
                          : "bg-sand lg:bg-paper lg:outline-2 lg:outline-hair";
                      return (
                        <div
                          key={si}
                          id={`ls-${idx}`}
                          data-current={isCur ? "true" : "false"}
                          className={`flex items-start gap-2 ${right ? "flex-row-reverse" : ""}`}
                        >
                          <div
                            className={`min-w-0 max-w-[88%] rounded-[22px] px-4 py-3 ${right ? "rounded-tr-md" : "rounded-tl-md"} ${tone}`}
                          >
                            <p className={`text-[14px] leading-[1.4] font-bold ${isCur ? "text-ink" : "text-ink-2"}`}>
                              <span lang="ja">{speakers[who]?.name ?? ""}</span>
                              {speakers[who] ? ` · ${speakers[who].name_vi}` : ""}
                            </p>
                            <p className="mt-1.5 text-[22px] leading-[2.1] [overflow-wrap:anywhere]">
                              <Ruby text={s.ruby || s.ja} hide={!showRuby} />
                            </p>
                            {showVi ? <p className={`text-base ${isCur ? "text-ink" : "text-ink-2"}`}>{s.vi}</p> : null}
                          </div>
                          <SpeakButton
                            text={rubyToReading(s.ruby || s.ja)}
                            label={s.ja}
                            pitch={pitchFor(speakers, s.speaker)}
                            rate={rate}
                            className="mt-1"
                          />
                        </div>
                      );
                    })}
                  </div>
                );
              })
            : null}
        </section>

        {passage.questions.length > 0 ? (
          <Questions
            key={passage.id}
            passageId={passage.id}
            questions={passage.questions}
            showRuby={showRuby}
            showVi={showVi}
            onSubmit={() => setOpened(true)}
          />
        ) : null}

        {transcriptShown && passage.glossary.length > 0 ? (
          <section aria-labelledby="r-glossary" className="mt-10">
            <SectionTitle id="r-glossary">Từ vựng trong bài</SectionTitle>
            <ul className="m-0 mt-4 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2">
              {passage.glossary.map((g, i) => (
                <li key={i} className="rounded-[16px] bg-sand px-4 py-3 lg:bg-paper lg:outline-2 lg:outline-hair">
                  <span lang="ja" className="font-jp text-[22px] leading-[1.4] font-bold">
                    {g.word}
                  </span>
                  {g.reading && g.reading !== g.word ? (
                    <span lang="ja" className="font-jp ml-2 text-base text-ink-2">
                      {g.reading}
                    </span>
                  ) : null}
                  <span className="block text-base">{g.vi}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <nav aria-label="Chuyển bài" className="mt-10 flex flex-wrap items-center justify-between gap-3">
          {prev ? (
            <Button href={`/nghe/${encodeURIComponent(prev.id)}`} variant="secondary">
              <span aria-hidden="true">←</span>
              Bài trước
            </Button>
          ) : (
            <span />
          )}
          <Button href="/nghe" variant="ghost">
            Về danh sách
          </Button>
          {next ? (
            <Button href={`/nghe/${encodeURIComponent(next.id)}`} variant="primary">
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
