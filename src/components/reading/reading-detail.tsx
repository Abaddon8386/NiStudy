"use client";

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
import {
  getReading,
  listReading,
  readingStudyDate,
  scoreReading,
  submitReading,
  type ReadingListItem,
  type ReadingPassage,
  type ReadingSentence,
} from "@/lib/learning/reading";

const wrap = "flex flex-col px-4 pt-4 pb-8 lg:px-10 lg:pt-10";
const FURIGANA_KEY = "nihongo:reading-furigana";
const TRANSLATION_KEY = "nihongo:reading-translation";

function readFlag(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === "1";
  } catch {
    return fallback;
  }
}
function writeFlag(key: string, value: boolean) {
  try {
    localStorage.setItem(key, value ? "1" : "0");
  } catch {
    /* không ghi được thì chỉ đổi trong phiên */
  }
}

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

type SaveState = "idle" | "saving" | "saved" | "error";

function Questions({ passage, showRuby, showVi }: { passage: ReadingPassage; showRuby: boolean; showVi: boolean }) {
  const qs = passage.questions;
  const [picked, setPicked] = useState<(number | null)[]>(() => qs.map(() => null));
  const [submitted, setSubmitted] = useState<number[] | null>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const [dup, setDup] = useState(false);
  const seq = useRef(0);
  const submittedDay = useRef("");

  const allPicked = picked.every((p) => p !== null);
  const score = submitted ? scoreReading(qs, submitted) : null;

  function persist(answers: number[], day: string) {
    const id = ++seq.current;
    setSave("saving");
    submitReading(passage.id, day, answers)
      .then((r) => {
        if (id !== seq.current) return;
        setDup(r.status === "duplicate");
        setSave("saved");
      })
      .catch(() => {
        if (id === seq.current) setSave("error");
      });
  }

  function submit() {
    if (!allPicked) return;
    const answers = picked as number[];
    // Chấm ngay ở máy; gửi máy chủ chạy nền.
    // Ngày học tính MỘT lần lúc nộp; thử lại gửi lại đúng ngày này.
    const day = readingStudyDate();
    submittedDay.current = day;
    setSubmitted(answers);
    setDup(false);
    persist(answers, day);
  }

  function reset() {
    seq.current++;
    setPicked(qs.map(() => null));
    setSubmitted(null);
    setSave("idle");
    setDup(false);
  }

  return (
    <section aria-labelledby="r-questions" className="mt-10">
      <SectionTitle id="r-questions">Câu hỏi</SectionTitle>
      <ol className="m-0 mt-4 flex list-none flex-col gap-4 p-0">
        {qs.map((q, i) => {
          const sel = picked[i];
          const done = submitted !== null;
          const right = score?.perQuestion[i] === true;
          return (
            <li key={i}>
              <Card tone="sand" className="flex flex-col gap-3">
                <p className="text-[14px] font-bold text-ink-2">Câu {i + 1}</p>
                <p className="text-[22px] leading-[2.1] [overflow-wrap:anywhere]">
                  <Ruby text={q.prompt_ruby || q.prompt_ja} hide={!showRuby} />
                </p>
                {showVi ? <p className="text-base text-ink-2">{q.prompt_vi}</p> : null}
                <div role="group" aria-label={`Đáp án câu ${i + 1}`} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {q.choices.map((c, k) => {
                    const isSel = sel === k;
                    const isAns = k === q.answer;
                    const state = !done
                      ? isSel
                        ? "bg-marker"
                        : "bg-paper hover:bg-hair"
                      : isAns
                        ? "bg-paper outline-4 outline-good"
                        : isSel
                          ? "bg-paper outline-4 outline-bad"
                          : "bg-paper opacity-60";
                    return (
                      <button
                        key={k}
                        type="button"
                        disabled={done}
                        aria-pressed={isSel}
                        onClick={() => setPicked((p) => p.map((v, n) => (n === i ? k : v)))}
                        className={`press flex min-h-12 flex-col items-center justify-center rounded-[20px] border-2 border-ink px-3 py-1 ${state}`}
                      >
                        <span lang="ja" className="font-jp text-[20px] leading-[1.4] font-medium">
                          {done && isAns ? "✓ " : done && isSel ? "✕ " : ""}
                          {c}
                        </span>
                        {showVi ? <span className="text-[14px] leading-[1.3] text-ink-2">{q.choices_vi[k]}</span> : null}
                      </button>
                    );
                  })}
                </div>
                <div aria-live="polite">
                  {done ? (
                    <>
                      <p className={`text-base font-bold ${right ? "text-good" : "text-bad"}`}>
                        {right ? "✓ Đúng" : "✕ Sai"}
                      </p>
                      <p className="mt-1 text-base">{q.explain_vi}</p>
                    </>
                  ) : null}
                </div>
              </Card>
            </li>
          );
        })}
      </ol>

      {!score ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="lg" disabled={!allPicked} onClick={submit}>
            Nộp bài
          </Button>
          {!allPicked ? <p className="text-base text-ink-2">Chọn đủ {qs.length} câu để nộp bài.</p> : null}
        </div>
      ) : (
        <div aria-live="polite" className="mt-4 flex flex-col gap-3">
          <Card tone="hero" className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[24px] leading-[1.2] font-extrabold">
              Đúng {score.correct}/{score.total} câu
            </p>
            <Button variant="onHero" onClick={reset}>
              Làm lại
            </Button>
          </Card>
          {save === "saving" ? <Notice tone="info">Đang lưu kết quả…</Notice> : null}
          {save === "saved" ? (
            <Notice tone="success">
              {dup ? "Hôm nay bạn đã nộp bài này, nên điểm XP không cộng thêm." : "Đã lưu kết quả."}
            </Notice>
          ) : null}
          {save === "error" ? (
            <div>
              <Notice tone="warn">Chưa lưu được kết quả, cần mạng.</Notice>
              <Button className="mt-3" variant="secondary" onClick={() => persist(submitted as number[], submittedDay.current)}>
                Thử lại
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </section>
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
          <Questions key={passage.id} passage={passage} showRuby={showRuby} showVi={showVi} />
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

export function ReadingDetail({ id }: { id: string }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);

  function load() {
    setFailed(false);
    setData(null);
    getReading(id)
      .then(async (passage) => {
        if (!passage) return { passage: null, prev: null, next: null };
        // Bài trước/sau trong cùng cấp độ; lỗi danh sách chỉ làm mất hai nút này.
        const list = (await listReading(passage.level).catch(() => [])) as ReadingListItem[];
        const i = list.findIndex((p) => p.id === passage.id);
        return { passage, prev: list[i - 1] ?? null, next: i >= 0 ? (list[i + 1] ?? null) : null };
      })
      .then(setData)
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
        <h1 className="sr-only">Bài đọc</h1>
        <Notice tone="error">Chưa tải được bài đọc.</Notice>
        <div className="mt-3 flex gap-3">
          <Button onClick={load}>Thử lại</Button>
          <Button href="/doc" variant="ghost">
            Về danh sách
          </Button>
        </div>
      </main>
    );
  }
  if (data === null) {
    return (
      <main id="noi-dung" tabIndex={-1} className={wrap} aria-busy="true">
        <h1 className="sr-only">Bài đọc</h1>
        <p role="status" className="text-center text-base text-ink-2">
          Đang tải…
        </p>
      </main>
    );
  }
  if (!data.passage) {
    return (
      <main id="noi-dung" tabIndex={-1} className={wrap}>
        <h1 className="sr-only">Bài đọc</h1>
        <EmptyState
          title="Không tìm thấy bài này"
          body="Bài có thể chưa được duyệt hoặc đường dẫn không đúng."
          action={<Button href="/doc">Về danh sách</Button>}
        />
      </main>
    );
  }
  return <Body key={data.passage.id} passage={data.passage} prev={data.prev} next={data.next} />;
}
