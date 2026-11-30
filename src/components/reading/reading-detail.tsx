"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { rubyToReading } from "@/ui/ruby-parse";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { EmptyState } from "@/ui/EmptyState";
import { Notice } from "@/ui/Notice";
import { Ruby } from "@/ui/Ruby";
import { SectionTitle } from "@/ui/SectionTitle";
import { SpeakButton } from "@/ui/SpeakButton";
import { speak, stopSpeaking, useJapaneseVoice } from "@/lib/speech";
import { FURIGANA_KEY, TRANSLATION_KEY, readFlag, writeFlag } from "./flags";
import { Questions } from "./questions";
import { ListeningBody } from "../listening/listening-body";
import {
  getReading,
  listReading,
  type ReadingKind,
  type ReadingListItem,
  type ReadingPassage,
  type ReadingSentence,
} from "@/lib/learning/reading";

const wrap = "flex flex-col px-4 pt-4 pb-8 lg:px-10 lg:pt-10";
const sentenceText = (s: ReadingSentence) => rubyToReading(s.ruby || s.ja);

/** Nút "Nghe cả bài": ẩn khi thiết bị không có giọng ja-JP (như SpeakButton). */
function ListenAll({ passage }: { passage: ReadingPassage }) {
  const { status, voice } = useJapaneseVoice();
  const [playing, setPlaying] = useState(false);
  const alive = useRef(true);
  const playingRef = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // Rời trang khi đang đọc cả bài thì dừng.
      if (playingRef.current) stopSpeaking();
    };
  }, []);
  if (status !== "ready") return null;
  const text = passage.paragraphs.map((p) => p.map(sentenceText).join("")).join("\n");
  return (
    <Button
      variant="secondary"
      aria-pressed={playing}
      data-playing={playing ? "true" : "false"}
      className={playing ? "!bg-marker" : undefined}
      onClick={() => {
        if (playing) {
          stopSpeaking();
          return;
        }
        let ended = false;
        speak(text, voice, {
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
      }}
    >
      <span aria-hidden="true">{playing ? "■" : "♪"}</span>
      {playing ? "Dừng" : "Nghe cả bài"}
    </Button>
  );
}

/** Một câu: chạm vào chữ để hiện/ẩn bản dịch riêng câu đó (ngược với nút Bản dịch chung). */
function TappableSentence({ s, showRuby, global }: { s: ReadingSentence; showRuby: boolean; global: boolean }) {
  const [flipped, setFlipped] = useState(false);
  // Đổi nút Bản dịch chung thì xóa lựa chọn riêng của câu.
  const [seenGlobal, setSeenGlobal] = useState(global);
  if (seenGlobal !== global) {
    setSeenGlobal(global);
    setFlipped(false);
  }
  const showVi = global !== flipped;
  return (
    <div className="flex items-start justify-between gap-2">
      <button
        type="button"
        aria-expanded={showVi}
        onClick={() => setFlipped((v) => !v)}
        className="press min-h-11 min-w-0 flex-1 rounded-xl px-1 text-left hover:bg-paper/60"
      >
        <span className="block text-[22px] leading-[2.1] [overflow-wrap:anywhere]">
          <Ruby text={s.ruby || s.ja} hide={!showRuby} />
        </span>
        {showVi ? <span className="block pb-1 text-base text-ink-2">{s.vi}</span> : null}
      </button>
      <SpeakButton text={sentenceText(s)} label={s.ja} className="mt-1.5" />
    </div>
  );
}

function Body({ passage, prev, next }: { passage: ReadingPassage; prev: ReadingListItem | null; next: ReadingListItem | null }) {
  const [showRuby, setShowRuby] = useState(() => readFlag(FURIGANA_KEY, true));
  const [showVi, setShowVi] = useState(() => readFlag(TRANSLATION_KEY, false));

  return (
    <main id="noi-dung" tabIndex={-1} className={wrap}>
      <Button href="/doc" variant="ghost" className="-ml-4 mb-1 self-start">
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

        <div role="group" aria-label="Tùy chọn đọc" className="mt-5 flex flex-wrap gap-3">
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
          <ListenAll passage={passage} />
        </div>
        <p className="mt-2 text-[14px] text-ink-2">Chạm vào một câu để xem hoặc ẩn bản dịch của câu đó.</p>

        <section aria-label="Nội dung bài đọc" className="mt-6 flex flex-col gap-4">
          {passage.paragraphs.map((para, pi) => (
            <Card key={pi} tone="sand" className="flex flex-col gap-1 lg:p-5">
              {para.map((s, si) => (
                <TappableSentence key={si} s={s} showRuby={showRuby} global={showVi} />
              ))}
            </Card>
          ))}
        </section>

        {passage.glossary.length > 0 ? (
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

        {passage.questions.length > 0 ? (
          <Questions key={passage.id} passageId={passage.id} questions={passage.questions} showRuby={showRuby} showVi={showVi} />
        ) : null}

        <nav aria-label="Chuyển bài" className="mt-10 flex flex-wrap items-center justify-between gap-3">
          {prev ? (
            <Button href={`/doc/${encodeURIComponent(prev.id)}`} variant="secondary">
              <span aria-hidden="true">←</span>
              Bài trước
            </Button>
          ) : (
            <span />
          )}
          <Button href="/doc" variant="ghost">
            Về danh sách
          </Button>
          {next ? (
            <Button href={`/doc/${encodeURIComponent(next.id)}`} variant="primary">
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

const PATH: Record<ReadingKind, string> = { reading: "/doc", listening: "/nghe" };
const NOUN: Record<ReadingKind, string> = { reading: "bài đọc", listening: "bài nghe" };

/**
 * Tải một bài và hiện đúng loại. `kind` là loại của trang đang mở: bài thuộc loại kia thì chuyển
 * hướng sang trang của loại đó (`/doc/<id>` <-> `/nghe/<id>`).
 */
export function ReadingDetail({ id, kind = "reading" }: { id: string; kind?: ReadingKind }) {
  const router = useRouter();
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const base = PATH[kind];
  const noun = NOUN[kind];

  function load() {
    setFailed(false);
    setData(null);
    getReading(id)
      .then(async (passage) => {
        if (!passage) return { passage: null, prev: null, next: null };
        if (passage.kind !== kind) {
          router.replace(`${PATH[passage.kind]}/${encodeURIComponent(passage.id)}`);
          return null;
        }
        // Bài trước/sau trong cùng cấp độ; lỗi danh sách chỉ làm mất hai nút này.
        const list = (await listReading(passage.level, kind).catch(() => [])) as ReadingListItem[];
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
        <h1 className="sr-only">{kind === "reading" ? "Bài đọc" : "Bài nghe"}</h1>
        <Notice tone="error">Chưa tải được {noun}.</Notice>
        <div className="mt-3 flex gap-3">
          <Button onClick={load}>Thử lại</Button>
          <Button href={base} variant="ghost">
            Về danh sách
          </Button>
        </div>
      </main>
    );
  }
  if (data === null) {
    return (
      <main id="noi-dung" tabIndex={-1} className={wrap} aria-busy="true">
        <h1 className="sr-only">{kind === "reading" ? "Bài đọc" : "Bài nghe"}</h1>
        <p role="status" className="text-center text-base text-ink-2">
          Đang tải…
        </p>
      </main>
    );
  }
  if (!data.passage) {
    return (
      <main id="noi-dung" tabIndex={-1} className={wrap}>
        <h1 className="sr-only">{kind === "reading" ? "Bài đọc" : "Bài nghe"}</h1>
        <EmptyState
          title="Không tìm thấy bài này"
          body="Bài có thể chưa được duyệt hoặc đường dẫn không đúng."
          action={<Button href={base}>Về danh sách</Button>}
        />
      </main>
    );
  }
  if (kind === "listening") return <ListeningBody key={data.passage.id} passage={data.passage} prev={data.prev} next={data.next} />;
  return <Body key={data.passage.id} passage={data.passage} prev={data.prev} next={data.next} />;
}
