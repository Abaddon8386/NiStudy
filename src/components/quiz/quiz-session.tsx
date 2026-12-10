"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { newId } from "@/lib/domain/review";
import { buildQuiz, QUIZ_LENGTH, scoreQuiz, type QuizMode, type QuizQuestion } from "@/lib/domain/quiz";
import { loadQuizData, submitQuiz, type QuizData } from "@/lib/learning/quiz";
import { speak, useJapaneseVoice } from "@/lib/speech";
import { BigKanji } from "@/ui/BigKanji";
import { buttonClasses } from "@/ui/button-styles";
import { EmptyState } from "@/ui/EmptyState";
import { Notice } from "@/ui/Notice";
import { skillById, toneClass } from "@/ui/skills";
import { QuizResult, type SaveState } from "./quiz-result";
import "@/components/review/review-v3.css";
import "./quiz-v3.css";

type Phase =
  | { kind: "loading" }
  | { kind: "offline" }
  | { kind: "menu" }
  | { kind: "not-enough"; available: number; mode: QuizMode }
  | { kind: "playing"; questions: QuizQuestion[] };

const MODE_KEY = "nihongo:quiz-mode";
function readMode(): QuizMode {
  try {
    return localStorage.getItem(MODE_KEY) === "listen" ? "listen" : "read";
  } catch {
    return "read";
  }
}
function writeMode(m: QuizMode) {
  try {
    localStorage.setItem(MODE_KEY, m);
  } catch {
    /* không ghi được thì bỏ qua */
  }
}

const quizSkill = skillById("trac-nghiem");

const shell =
  "mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-4 pt-3 pb-6 lg:max-w-[640px] lg:px-0 lg:pt-6";
const primaryBtn =
  "press-3d inline-flex min-h-14 items-center justify-center rounded-full border-2 border-ink bg-marker px-8 text-[18px] font-bold text-ink";
const linkBtn = "inline-flex min-h-11 items-center text-base underline underline-offset-4";

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}
const useOnline = () =>
  useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );

export function QuizSession() {
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [finished, setFinished] = useState(false);
  const [save, setSave] = useState<SaveState>("saving");
  const quizId = useRef("");
  const sent = useRef(false);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const promptRef = useRef<HTMLDivElement>(null);
  const online = useOnline();
  const data = useRef<QuizData | null>(null);
  const { status: voiceStatus, voice } = useJapaneseVoice();
  const listenOk = voiceStatus === "ready";
  const [pickedMode, setPickedMode] = useState<QuizMode>(readMode);
  const mode: QuizMode = pickedMode === "listen" && listenOk ? "listen" : "read";
  const [playing, setPlaying] = useState(false);

  /** Phát cách đọc của câu nghe; phải gọi ngay trong thao tác bấm/phím (iOS). */
  const play = useCallback(
    (question: QuizQuestion | undefined) => {
      if (!question || question.type !== "listen-meaning" || !question.promptReading) return;
      setPlaying(true);
      speak(question.promptReading, voice, { onEnd: () => setPlaying(false) });
    },
    [voice],
  );

  const reset = useCallback(() => {
    setIndex(0);
    setAnswers([]);
    setFinished(false);
    setSave("saving");
    sent.current = false;
    quizId.current = newId();
  }, []);

  /** Dựng bài từ dữ liệu đã tải, chạy đồng bộ trong thao tác bấm để phát được âm thanh câu đầu. */
  const begin = useCallback(
    (m: QuizMode) => {
      if (!data.current) return;
      reset();
      const b = buildQuiz(data.current.learned, data.current.pool, Math.random, m);
      if (!b.ok) return setPhase({ kind: "not-enough", available: b.available, mode: m });
      setPhase({ kind: "playing", questions: b.questions });
      play(b.questions[0]);
    },
    [reset, play],
  );

  const start = useCallback(async () => {
    setPhase({ kind: "loading" });
    reset();
    if (!navigator.onLine) return setPhase({ kind: "offline" });
    const r = await loadQuizData();
    if (!r.ok) return setPhase({ kind: "offline" });
    data.current = r.data;
    setPhase({ kind: "menu" });
  }, [reset]);

  useEffect(() => {
    // Tải dữ liệu khi vào trang.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void start();
  }, [start]);

  // Có mạng lại (sự kiện online) thì tự mở bài (FR-26: thông báo tự ẩn).
  useEffect(() => {
    if (phase.kind !== "offline") return;
    const retry = () => void start();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [phase.kind, start]);

  const questions = phase.kind === "playing" ? phase.questions : null;
  const q = questions && !finished ? questions[index] : null;
  const chosen = answers[index] ?? null;
  const answered = chosen !== null;

  const choose = useCallback(
    (i: number) => {
      if (!q || answers[index] != null) return;
      setAnswers((a) => {
        const n = a.slice();
        n[index] = i;
        return n;
      });
    },
    [q, answers, index],
  );

  const next = useCallback(() => {
    if (!questions || answers[index] == null) return;
    if (index + 1 >= questions.length) setFinished(true);
    else {
      setIndex(index + 1);
      play(questions[index + 1]);
    }
  }, [questions, answers, index, play]);

  // Phím tắt: 1 đến 4 chọn, Enter sang câu tiếp (NFR-06). Enter trên nút để nút tự xử lý.
  useEffect(() => {
    if (!q) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        choose(Number(e.key) - 1);
      } else if ((e.key === "r" || e.key === "R") && q.type === "listen-meaning") {
        e.preventDefault();
        play(q);
      } else if (e.key === "Enter" && answers[index] != null) {
        if ((e.target as HTMLElement | null)?.closest("button, a")) return;
        e.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, choose, next, answers, index, play]);

  // Chọn xong thì focus nút "Câu tiếp"; câu mới thì focus vùng đề.
  useEffect(() => {
    if (answered) nextBtn.current?.focus();
  }, [answered]);
  useEffect(() => {
    if (q && !answered) promptRef.current?.focus({ preventScroll: true });
    // Chỉ khi đổi câu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, phase.kind]);

  const score = useMemo(() => (questions && finished ? scoreQuiz(questions, answers) : null), [questions, finished, answers]);

  const send = useCallback(async (correct: number) => {
    setSave("saving");
    try {
      await submitQuiz(quizId.current, correct); // 'accepted' và 'duplicate' đều là đã lưu
      setSave("saved");
    } catch {
      setSave("failed");
    }
  }, []);

  useEffect(() => {
    if (!score || sent.current) return;
    sent.current = true;
    // Gửi một lần khi hết bài.
    void send(score.correct);
  }, [score, send]);

  // Có mạng lại (sự kiện online) sau khi gửi lỗi thì tự gửi lại với cùng quiz_id.
  useEffect(() => {
    if (save !== "failed" || !score) return;
    const retry = () => void send(score.correct);
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [save, score, send]);

  if (phase.kind === "loading") {
    return (
      <main id="noi-dung" tabIndex={-1} className={shell} aria-busy="true">
        <h1 className="sr-only">Trắc nghiệm</h1>
        <p role="status" className="my-auto text-center text-base text-ink-2">
          Đang chuẩn bị câu hỏi…
        </p>
      </main>
    );
  }

  if (phase.kind === "offline") {
    return (
      <main id="noi-dung" tabIndex={-1} className={shell}>
        <h1 className="sr-only">Trắc nghiệm</h1>
        <div className="my-auto px-4 text-center">
          <p role="alert" className="text-[24px] leading-snug font-bold">
            Trắc nghiệm cần kết nối mạng.
          </p>
          <p className="mt-2 text-base text-ink-2">Có mạng lại, bài sẽ tự mở. Bạn cũng có thể thử lại ngay.</p>
          <button type="button" onClick={() => void start()} className={`mt-6 ${primaryBtn}`}>
            Thử lại
          </button>
          <p className="mt-4">
            <Link href="/" className={linkBtn}>
              Về trang chính
            </Link>
          </p>
        </div>
      </main>
    );
  }

  if (phase.kind === "menu") {
    const modes: { value: QuizMode; title: string; glyph: string; hint: string; locked: boolean }[] = [
      { value: "read", title: "Đọc", glyph: "読", hint: "Chọn nghĩa, chữ hoặc âm Hán Việt", locked: false },
      { value: "listen", title: "Nghe", glyph: "聞", hint: "Nghe từ, chọn nghĩa", locked: !listenOk },
    ];
    const noVoice = voiceStatus === "unsupported" || voiceStatus === "no-voice";
    return (
      <main id="noi-dung" tabIndex={-1} className={shell}>
        <header>
          <Link href="/" className="inline-flex min-h-11 min-w-11 items-center rounded-full px-2 text-base font-medium">
            Thoát
          </Link>
        </header>
        <div className="my-auto flex flex-col gap-4 py-4">
          <section className={`relative overflow-hidden rounded-[32px] p-6 lg:p-8 ${toneClass[quizSkill.tone]}`}>
            <span
              aria-hidden="true"
              lang="ja"
              className="font-jp pointer-events-none absolute -right-3 -bottom-8 text-[190px] leading-none font-extrabold opacity-20 select-none"
            >
              {quizSkill.glyph}
            </span>
            <h1 className="relative text-[40px] leading-[1.15] font-extrabold">Trắc nghiệm</h1>
            <p className="relative mt-1 text-[18px] text-balance">10 câu nhanh, mỗi câu đúng +1 XP.</p>
          </section>
          <Link
            href="/thi-thu"
            data-testid="mock-entry"
            className="press flex min-h-[88px] items-center gap-4 rounded-[24px] border-2 border-ink bg-marker p-4"
          >
            <span aria-hidden="true" lang="ja" className="font-jp text-[44px] leading-none font-bold">
              試
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[20px] leading-tight font-bold">Thi thử N5 / N4</span>
              <span className="block text-base leading-snug">40 phút, 4 phần, chấm theo từng phần</span>
            </span>
            <span aria-hidden="true" className="text-[24px] font-bold">
              →
            </span>
          </Link>
          <fieldset className="m-0 border-0 p-0">
            <legend className="text-base font-bold text-ink-2">Chọn chế độ</legend>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {modes.map((m) => {
                const checked = m.value === mode;
                return (
                  <label
                    key={m.value}
                    className={`press relative flex min-h-[132px] flex-col items-start justify-between gap-2 rounded-[24px] border-2 p-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${
                      m.locked
                        ? "cursor-not-allowed border-ring bg-hair text-ink-2"
                        : checked
                          ? "cursor-pointer border-ink bg-marker"
                          : "cursor-pointer border-ink bg-paper hover:bg-sand"
                    }`}
                  >
                    <input
                      type="radio"
                      name="quiz-mode"
                      value={m.value}
                      checked={checked}
                      disabled={m.locked}
                      onChange={() => {
                        setPickedMode(m.value);
                        writeMode(m.value);
                      }}
                      className="absolute inset-0 size-full cursor-[inherit] opacity-0"
                    />
                    <span aria-hidden="true" lang="ja" className="font-jp text-[44px] leading-none font-bold">
                      {m.glyph}
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-[20px] leading-tight font-bold">
                        {m.title}
                        {checked && !m.locked ? (
                          <span aria-hidden="true" className="flex size-6 items-center justify-center rounded-full bg-ink text-[14px] text-paper">
                            ✓
                          </span>
                        ) : null}
                      </span>
                      <span className="block text-[14px] leading-snug">{m.hint}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            {noVoice ? (
              <p data-testid="listen-locked" className="mt-3 text-base text-ink-2">
                Thiết bị chưa có giọng tiếng Nhật —{" "}
                <Link href="/cai-dat" className="font-medium text-ink underline underline-offset-4">
                  xem Cài đặt › Âm thanh
                </Link>
              </p>
            ) : null}
          </fieldset>
          <button type="button" onClick={() => begin(mode)} className={`${primaryBtn} w-full`}>
            Bắt đầu
          </button>
        </div>
      </main>
    );
  }

  if (phase.kind === "not-enough") {
    const have = Math.min(phase.available, QUIZ_LENGTH);
    return (
      <main
        id="noi-dung"
        tabIndex={-1}
        className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col bg-paper px-4 py-6 lg:max-w-[640px] lg:bg-ground lg:px-0 lg:py-10"
      >
        <h1 className="sr-only">Trắc nghiệm</h1>
        <div className="my-auto [&>div>div:last-child]:self-stretch">
          <EmptyState
            title="Chưa đủ thẻ để làm trắc nghiệm"
            body={
              <span data-testid="not-enough">
                Bạn cần học thêm thẻ để làm trắc nghiệm {phase.mode === "listen" ? "nghe (từ vựng có cách đọc) " : ""}(cần ít nhất {QUIZ_LENGTH} câu, hiện có {phase.available}).
              </span>
            }
            action={
              <div className="flex flex-col gap-4">
                <div>
                  <p className="text-base font-medium">
                    Đã học {have}/{QUIZ_LENGTH} thẻ cần thiết
                  </p>
                  <div
                    role="progressbar"
                    aria-label="Số thẻ đã học so với số thẻ cần thiết"
                    aria-valuemin={0}
                    aria-valuemax={QUIZ_LENGTH}
                    aria-valuenow={have}
                    className="mt-2 h-3 w-full overflow-hidden rounded-full bg-hair"
                  >
                    <div className="progress-fill h-full rounded-full bg-teal" style={{ width: `${(have / QUIZ_LENGTH) * 100}%` }} />
                  </div>
                </div>
                <Link href="/on-tap" className={buttonClasses("primary", "lg")}>
                  Ôn tập
                </Link>
              </div>
            }
          />
          <p className="mt-4 text-center">
            <button type="button" onClick={() => setPhase({ kind: "menu" })} className={`${linkBtn} mr-4`}>
              Chọn chế độ khác
            </button>
            <Link href="/" className={linkBtn}>
              Về trang chính
            </Link>
          </p>
        </div>
      </main>
    );
  }

  if (score) {
    return <QuizResult score={score} save={save} onRetry={() => void send(score.correct)} onAgain={() => begin(mode)} />;
  }

  if (!q || !questions) return null;
  const total = questions.length;
  const correct = answered && chosen === q.correctIndex;
  const hanViet = q.type === "kanji-hanviet";
  const listen = q.type === "listen-meaning";
  const optText = hanViet
    ? "text-[22px] leading-[1.25] font-extrabold lg:text-[24px]"
    : q.optionsAreJapanese
      ? "text-[20px] leading-[1.3] font-medium"
      : "text-[18px] leading-[1.3] font-medium";

  return (
    <div className="rv-stage min-h-dvh w-full">
      <main id="noi-dung" tabIndex={-1} className={shell}>
      <h1 className="sr-only">Trắc nghiệm</h1>
      <header className="flex items-center gap-3">
        <Link href="/" className="inline-flex min-h-11 min-w-11 items-center rounded-full px-2 text-base font-medium">
          Thoát
        </Link>
        <div
          role="progressbar"
          aria-label="Tiến độ trắc nghiệm"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={index}
          className="rv-road min-w-0 flex-1"
        >
          <div className="rv-road-fill" style={{ clipPath: `inset(0 ${100 - (index / total) * 100}% 0 0 round 9999px)` }} />
          <span aria-hidden="true" className="rv-road-track" style={{ transform: `translateX(${(index / total) * 100}%)` }}>
            <span className="rv-road-walker" />
          </span>
        </div>
        <p aria-live="polite" className="min-w-14 text-right text-base font-bold tabular-nums">
          <span className="sr-only">Câu </span>
          {index + 1} / {total}
        </p>
      </header>
      {!online ? (
        <Notice tone="warn" className="mt-3">
          Đang mất mạng. Bạn vẫn làm tiếp được, kết quả sẽ gửi khi có mạng.
        </Notice>
      ) : null}

      <div className="my-3 flex flex-1 flex-col justify-start gap-3 sm:justify-center sm:gap-5">
        <div
          key={index}
          ref={promptRef}
          tabIndex={-1}
          role="group"
          aria-label={`Câu ${index + 1} trên ${total}`}
          className="card-in q-prompt flex flex-col items-center rounded-[28px] bg-paper px-3 py-4 text-center focus-visible:outline-none! lg:py-6"
        >
          <p className="text-[15px] font-bold text-ink-2">
            {listen
              ? "Nghe và chọn nghĩa đúng"
              : q.type === "vocab-meaning"
                ? "Từ này nghĩa là gì?"
                : q.type === "vocab-word"
                  ? "Nghĩa này là từ nào?"
                  : "Âm Hán Việt của chữ này?"}
          </p>
          {listen ? (
            <button
              type="button"
              aria-label="Nghe lại"
              aria-keyshortcuts="R"
              aria-pressed={playing}
              data-testid="listen-replay"
              onClick={() => play(q)}
              className={`press mt-4 inline-flex size-16 items-center justify-center rounded-full border-2 border-ink text-ink ${
                playing ? "bg-marker" : "bg-paper hover:bg-sand"
              }`}
            >
              <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" fill="currentColor" />
                <path d="M15.5 9a4 4 0 0 1 0 6" />
                <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
              </svg>
            </button>
          ) : null}
          {listen && !answered ? null : q.promptIsJapanese ? (
            <BigKanji text={q.prompt} variant="quiz" kanji={hanViet} testId="quiz-prompt" className="mt-4" />
          ) : (
            <p data-testid="quiz-prompt" className="mt-4 text-[32px] leading-[1.25] font-extrabold">
              {q.prompt}
            </p>
          )}
          {q.promptReading && !(listen && !answered) ? (
            <p lang="ja" className="mt-3 text-[24px] leading-snug text-ink-2">
              {q.promptReading}
            </p>
          ) : null}
        </div>

        <div role="group" aria-label="Các lựa chọn" className="grid gap-3.5">
          {q.options.map((opt, i) => {
            const isRight = answered && i === q.correctIndex;
            const isWrong = answered && i === chosen && i !== q.correctIndex;
            return (
              <button
                key={i}
                type="button"
                onClick={() => choose(i)}
                aria-disabled={answered}
                aria-keyshortcuts={String(i + 1)}
                data-state={isRight ? "right" : isWrong ? "wrong" : answered ? "muted" : undefined}
                className={`q-opt flex ${hanViet ? "min-h-16" : "min-h-14"} w-full items-center gap-3 rounded-[20px] px-4 py-2 text-left ${answered ? "cursor-default" : ""}`}
              >
                <span
                  aria-hidden="true"
                  className="hidden size-8 flex-none items-center justify-center rounded-lg bg-sand text-[14px] font-bold text-ink-2 [@media(hover:hover)_and_(pointer:fine)]:flex"
                >
                  {i + 1}
                </span>
                <span lang={q.optionsAreJapanese ? "ja" : undefined} data-testid="opt-text" className={`min-w-0 flex-1 break-words ${optText}`}>
                  {opt}
                </span>
                {isRight ? (
                  <>
                    <span aria-hidden="true" className="flex size-7 flex-none items-center justify-center rounded-full bg-good text-base font-bold text-white">
                      ✓
                    </span>
                    <span className="flex-none rounded-full bg-paper px-3 py-0.5 text-base font-bold">Đáp án đúng</span>
                  </>
                ) : null}
                {isWrong ? (
                  <>
                    <span aria-hidden="true" className="flex size-7 flex-none items-center justify-center rounded-full bg-bad text-base font-bold text-white">
                      ✕
                    </span>
                    <span className="flex-none rounded-full bg-paper px-3 py-0.5 text-base font-bold">Bạn chọn</span>
                  </>
                ) : null}
              </button>
            );
          })}
        </div>

        <p aria-live="assertive" data-testid="answer-feedback" className="min-h-7 text-[20px] font-bold">
          {answered ? (
            correct ? (
              <span className="text-good">
                <span aria-hidden="true">✓ </span>Đúng!
              </span>
            ) : (
              <span className="text-bad">
                <span aria-hidden="true">✕ </span>Sai. Đáp án đúng:{" "}
                <span lang={q.optionsAreJapanese ? "ja" : undefined}>{q.options[q.correctIndex]}</span>
              </span>
            )
          ) : null}
        </p>
      </div>

      <div className="min-h-14">
        {answered ? (
          <button ref={nextBtn} type="button" onClick={next} className={buttonClasses("primary", "lg", "w-full")}>
            {index + 1 >= total ? "Xem kết quả" : "Câu tiếp"}
            <kbd
              aria-hidden="true"
              className="hidden rounded-md bg-paper/20 px-1.5 font-sans text-[14px] font-medium [@media(hover:hover)_and_(pointer:fine)]:inline-flex"
            >
              Enter
            </kbd>
          </button>
        ) : null}
      </div>
      <p className="mt-2 hidden text-center text-[14px] text-ink-2 md:block" data-testid="shortcut-hint">
        Phím tắt: <kbd className="font-sans font-bold">1</kbd> đến <kbd className="font-sans font-bold">4</kbd> chọn ·{" "}
        <kbd className="font-sans font-bold">Enter</kbd> câu tiếp
        {listen ? (
          <>
            {" "}
            · <kbd className="font-sans font-bold">R</kbd> nghe lại
          </>
        ) : null}
      </p>
      </main>
    </div>
  );
}
