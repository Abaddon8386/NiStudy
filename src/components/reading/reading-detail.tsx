"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { rubyToReading } from "@/ui/ruby-parse";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { EmptyState } from "@/ui/EmptyState";
import { Notice } from "@/ui/Notice";
import { Ruby, type LookupTarget } from "@/ui/Ruby";
import { useWordLookup } from "../lookup/lookup-sheet";
import { useRovingRuby } from "../lookup/use-roving-ruby";
import { Fold } from "@/ui/Fold";
import { LessonHero, heroButtonVariant } from "@/ui/LessonHero";
import { ToggleChip } from "@/ui/ToggleChip";
import { SpeakButton } from "@/ui/SpeakButton";
import { NoVoiceHint } from "@/ui/NoVoiceHint";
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
import { Loader } from "@/ui/Loader";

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
      variant={heroButtonVariant("doc")}
      size="lg"
      aria-pressed={playing}
      data-playing={playing ? "true" : "false"}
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

/**
 * Một câu: chạm vào khoảng trống của câu (hoặc nút Dịch) để hiện/ẩn bản dịch riêng câu đó (ngược với nút Bản dịch chung);
 * chạm vào cụm có furigana thì mở bảng tra từ. Nút Dịch tách riêng để không lồng nút trong nút.
 */
function TappableSentence({
  s,
  showRuby,
  global,
  onLookup,
}: {
  s: ReadingSentence;
  showRuby: boolean;
  global: boolean;
  onLookup: (t: LookupTarget) => void;
}) {
  const [flipped, setFlipped] = useState(false);
  // Đổi nút Bản dịch chung thì xóa lựa chọn riêng của câu.
  const [seenGlobal, setSeenGlobal] = useState(global);
  if (seenGlobal !== global) {
    setSeenGlobal(global);
    setFlipped(false);
  }
  const showVi = global !== flipped;
  // Đang kéo chọn chữ (để chép) thì không đổi trạng thái.
  const toggle = () => {
    if (window.getSelection()?.toString()) return;
    setFlipped((v) => !v);
  };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-1">
        <div
          data-testid="sentence"
          onClick={toggle}
          className="min-h-11 min-w-0 max-w-full cursor-pointer rounded-xl px-1 text-left hover:bg-paper/60"
        >
          <span className="block text-[22px] leading-[2.1] [overflow-wrap:anywhere]">
            <Ruby text={s.ruby || s.ja} hide={!showRuby} onLookup={onLookup} />
          </span>
        </div>
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            aria-expanded={showVi}
            aria-label={`Dịch câu: ${s.ja}`}
            onClick={() => setFlipped((v) => !v)}
            className="press inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-2 text-[14px] font-bold text-ink-2 hover:bg-paper/60"
          >
            Dịch
          </button>
          <SpeakButton text={sentenceText(s)} label={s.ja} />
        </div>
      </div>
      {showVi ? (
        <p data-testid="sentence-vi" onClick={toggle} className="cursor-pointer px-1 pb-1 text-base text-ink-2">
          {s.vi}
        </p>
      ) : null}
    </div>
  );
}

function Body({ passage, prev, next }: { passage: ReadingPassage; prev: ReadingListItem | null; next: ReadingListItem | null }) {
  const [showRuby, setShowRuby] = useState(() => readFlag(FURIGANA_KEY, true));
  const [showVi, setShowVi] = useState(() => readFlag(TRANSLATION_KEY, false));
  const { onLookup, sheet } = useWordLookup();
  const { ref: rovingRef, props: rovingProps, hint: rovingHint } = useRovingRuby();

  return (
    <main id="noi-dung" tabIndex={-1} className={wrap}>
      <div className="mx-auto w-full lg:max-w-[760px]">
        <Button href="/doc" variant="ghost" className="-ml-4 mb-1 self-start">
          <span aria-hidden="true">←</span>
          Về danh sách
        </Button>
        <LessonHero
          skill="doc"
          ruby
          eyebrow={`${passage.level} · Bài ${passage.sort} · ${passage.topic}`}
          title={<Ruby text={passage.titleRuby || passage.titleJa} hide={!showRuby} />}
          subtitle={passage.title}
        >
          <ListenAll passage={passage} />
        </LessonHero>

        <NoVoiceHint className="mt-3" />

        <div role="group" aria-label="Tùy chọn đọc" className="mt-5 flex flex-wrap gap-3">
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
        </div>
        <p className="mt-2 text-[14px] text-ink-2">Chạm vào chữ có furigana để tra nghĩa. Nút Dịch hiện bản dịch của từng câu.</p>

        <section
          ref={rovingRef}
          {...rovingProps}
          aria-label="Nội dung bài đọc"
          className="mt-6 flex flex-col gap-4"
        >
          {rovingHint}
          {passage.paragraphs.map((para, pi) => (
            <Card key={pi} tone="sand" className="flex flex-col gap-1 lg:p-5">
              {para.map((s, si) => (
                <TappableSentence key={si} s={s} showRuby={showRuby} global={showVi} onLookup={onLookup} />
              ))}
            </Card>
          ))}
        </section>

        {passage.glossary.length > 0 ? (
          <div className="mt-8">
            <Fold id="r-glossary" title="Từ vựng trong bài" hint={`${passage.glossary.length} từ`}>
              <ul className="m-0 mt-1 mb-3 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2">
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
            </Fold>
          </div>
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
      {sheet}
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
        <Loader />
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
