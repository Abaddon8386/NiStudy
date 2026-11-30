"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { rubyToReading } from "@/ui/ruby-parse";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Notice } from "@/ui/Notice";
import { Ruby } from "@/ui/Ruby";
import { SpeakButton } from "@/ui/SpeakButton";
import { speak, stopSpeaking, useJapaneseVoice } from "@/lib/speech";
import { SPEED_RATE, type ListeningSpeed } from "@/lib/learning/listening";
import {
  choiceTurnCount,
  currentKaiwaUser,
  optionOrder,
  saveKaiwaDone,
  type KaiwaScript,
} from "@/lib/learning/kaiwa";
import { FURIGANA_KEY, TRANSLATION_KEY, readFlag, writeFlag } from "../reading/flags";

// Cùng khóa với /nghe để tốc độ dùng chung.
const SPEED_KEY = "nihongo:listening-speed";
const PITCH = 1.0;

function readSpeed(): ListeningSpeed {
  try {
    return localStorage.getItem(SPEED_KEY) === "slow" ? "slow" : "normal";
  } catch {
    return "normal";
  }
}

/** Chỗ cắm ghi âm "Ghi lại câu này" (module `src/lib/recording`, source = 'kaiwa'). */
export type RenderRecord = (ctx: { itemId: string; lineIndex: number; text: string; rate: number }) => ReactNode;

export function KaiwaPlayer({ script, renderRecord }: { script: KaiwaScript; renderRecord?: RenderRecord }) {
  const { status, voice } = useJapaneseVoice();
  const noVoice = status === "no-voice" || status === "unsupported";
  const [showRuby, setShowRuby] = useState(() => readFlag(FURIGANA_KEY, true));
  const [showVi, setShowVi] = useState(() => readFlag(TRANSLATION_KEY, false));
  const [speed, setSpeed] = useState<ListeningSpeed>(readSpeed);
  const rate = SPEED_RATE[speed];

  const { turns } = script;
  const total = choiceTurnCount(turns);
  const [started, setStarted] = useState(false);
  // Số lượt đã hiện đầy đủ trong khung chat, và lượt u đang chờ chọn (nếu có).
  const [shown, setShown] = useState(0);
  const [choosing, setChoosing] = useState<number | null>(null);
  // Phương án sai đã chọn theo lượt (chỉ số gốc trong options).
  const [wrong, setWrong] = useState<Record<number, number[]>>({});
  const [lastFeedback, setLastFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const alive = useRef(true);
  const savedRef = useRef(false);
  const startedRef = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (startedRef.current) stopSpeaking();
    };
  }, []);

  const finished = started && choosing === null && shown >= turns.length;
  const score = Object.keys(wrong).length;
  const firstTry = total - score;

  // Lưu hoàn thành đúng một lần cho mỗi lượt chơi.
  useEffect(() => {
    if (!finished || savedRef.current) return;
    savedRef.current = true;
    const result = { score: firstTry, total };
    void currentKaiwaUser().then((uid) => {
      if (uid) saveKaiwaDone(uid, script.id, result);
    });
  }, [finished, firstTry, total, script.id]);

  // Khung chat luôn cuộn tới lượt mới nhất.
  useEffect(() => {
    const el = document.getElementById("kw-end");
    if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest" });
  }, [shown, choosing, finished]);

  function say(ruby: string) {
    speak(rubyToReading(ruby), voice, { pitch: PITCH, rate });
  }

  /** Hiện lượt `i` (gọi trong thao tác bấm để iOS cho phép phát tiếng). */
  function reveal(i: number) {
    if (i >= turns.length) {
      setShown(turns.length);
      setChoosing(null);
      return;
    }
    const t = turns[i];
    if (t.speaker === "u") {
      setShown(i);
      setChoosing(i);
      return;
    }
    say(t.ruby || t.ja);
    setShown(i + 1);
    setChoosing(turns[i + 1]?.speaker === "u" ? i + 1 : null);
  }

  function start() {
    startedRef.current = true;
    setStarted(true);
    reveal(0);
  }

  function pick(turnIndex: number, optionIndex: number) {
    const t = turns[turnIndex];
    if (t.speaker !== "u" || choosing !== turnIndex) return;
    const opt = t.options[optionIndex];
    if (!opt.correct) {
      setWrong((w) => ((w[turnIndex] ?? []).includes(optionIndex) ? w : { ...w, [turnIndex]: [...(w[turnIndex] ?? []), optionIndex] }));
      setLastFeedback({ ok: false, text: opt.feedback_vi });
      return;
    }
    setLastFeedback({ ok: true, text: opt.feedback_vi });
    say(opt.ruby || opt.ja);
    setShown(turnIndex + 1);
    setChoosing(null);
  }

  function restart() {
    stopSpeaking();
    savedRef.current = false;
    startedRef.current = false;
    setStarted(false);
    setShown(0);
    setChoosing(null);
    setWrong({});
    setLastFeedback(null);
  }

  const speakers = script.speakers;
  const other = speakers.find((s) => s.id === "p");
  const me = speakers.find((s) => s.id === "u");
  const lastU = (() => {
    for (let i = shown - 1; i >= 0; i--) if (turns[i].speaker === "u") return i;
    return -1;
  })();

  return (
    <main id="noi-dung" tabIndex={-1} className="flex flex-col px-4 pt-4 pb-8 lg:px-10 lg:pt-10">
      <Button href="/kaiwa" variant="ghost" className="-ml-4 mb-1 self-start">
        <span aria-hidden="true">←</span>
        Về danh sách
      </Button>
      <div className="mx-auto w-full lg:max-w-[760px]">
        <div className="rounded-[28px] bg-teal p-6 text-white lg:p-8">
          <p className="text-[14px] font-bold tracking-wide">
            {script.level} · Kaiwa {script.sort}
          </p>
          <h1 className="mt-3 text-[32px] leading-[1.8] font-extrabold [overflow-wrap:anywhere] lg:text-[40px]">
            <Ruby text={script.titleRuby || script.titleJa} hide={!showRuby} />
          </h1>
          <p className="mt-2 text-[20px] leading-[1.35] font-semibold">{script.title}</p>
        </div>

        <p className="mt-5 text-base">
          <span className="font-bold">Bối cảnh: </span>
          {script.sceneVi}
        </p>
        <p className="mt-1 text-base">
          <span className="font-bold">Vai của bạn: </span>
          {script.roleVi}
        </p>

        {noVoice ? (
          <div className="mt-5">
            <Notice tone="warn">
              Thiết bị chưa có giọng tiếng Nhật nên chưa đọc thành tiếng được. Bạn vẫn chơi được bằng cách đọc chữ trên màn
              hình. Muốn nghe, hãy thêm giọng ja-JP trong cài đặt giọng nói của hệ điều hành rồi tải lại trang.
            </Notice>
          </div>
        ) : null}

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
            <div role="group" aria-label="Tốc độ đọc" className="flex gap-2">
              {(["slow", "normal"] as const).map((v) => (
                <Button
                  key={v}
                  variant="secondary"
                  aria-pressed={speed === v}
                  className={speed === v ? "!bg-marker" : undefined}
                  onClick={() => {
                    try {
                      localStorage.setItem(SPEED_KEY, v);
                    } catch {
                      /* chỉ đổi trong phiên */
                    }
                    setSpeed(v);
                  }}
                >
                  {v === "slow" ? `Chậm (${SPEED_RATE.slow})` : `Thường (${SPEED_RATE.normal})`}
                </Button>
              ))}
            </div>
          ) : null}
        </div>

        {!started ? (
          <Card tone="sand" className="mt-6 flex flex-col items-start gap-3 lg:p-5">
            <p className="text-base">
              Bạn đóng vai <span className="font-bold">{me?.name_vi ?? "người học"}</span>
              {other ? (
                <>
                  , nói chuyện với <span className="font-bold">{other.name_vi}</span>
                </>
              ) : null}
              . Đến lượt bạn, chọn câu trả lời tự nhiên nhất trong 3 câu.
            </p>
            <Button size="lg" onClick={start}>
              <span aria-hidden="true">▶</span>
              Bắt đầu
            </Button>
          </Card>
        ) : (
          <section aria-label="Hội thoại" className="mt-6 flex flex-col gap-3">
            {turns.slice(0, shown).map((t, i) => {
              const mine = t.speaker === "u";
              const line = t.speaker === "u" ? (t.options.find((o) => o.correct) ?? t.options[0]) : t;
              const who = mine ? me : other;
              return (
                <div key={i} data-turn={i} className={`flex items-start gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                  <div
                    className={`min-w-0 max-w-[88%] rounded-[22px] px-4 py-3 ${mine ? "rounded-tr-md bg-paper outline-2 outline-ink" : "rounded-tl-md bg-sand lg:bg-paper lg:outline-2 lg:outline-hair"}`}
                  >
                    <p className="text-[14px] leading-[1.4] font-bold text-ink-2">
                      <span lang="ja">{who?.name ?? ""}</span>
                      {who ? ` · ${who.name_vi}` : ""}
                    </p>
                    <p className="mt-1.5 text-[22px] leading-[2.1] [overflow-wrap:anywhere]">
                      <Ruby text={line.ruby || line.ja} hide={!showRuby} />
                    </p>
                    {showVi ? <p className="text-base text-ink-2">{line.vi}</p> : null}
                    {mine && i === lastU && renderRecord ? <div className="mt-2">{renderRecord({ itemId: script.id, lineIndex: i, text: rubyToReading(line.ruby || line.ja), rate })}</div> : null}
                  </div>
                  <SpeakButton text={rubyToReading(line.ruby || line.ja)} label={line.ja} pitch={PITCH} rate={rate} className="mt-1" />
                </div>
              );
            })}

            {choosing !== null && turns[choosing].speaker === "u"
              ? (() => {
                  const t = turns[choosing];
                  if (t.speaker !== "u") return null;
                  const bad = wrong[choosing] ?? [];
                  const order = optionOrder(script.id, choosing, t.options.length);
                  return (
                    <Card tone="outlined" className="!p-4" aria-label="Lượt của bạn">
                      <p className="text-base font-bold">Lượt của bạn: chọn câu trả lời</p>
                      <ul className="m-0 mt-3 flex list-none flex-col gap-3 p-0">
                        {order.map((oi) => {
                          const o = t.options[oi];
                          const isBad = bad.includes(oi);
                          return (
                            <li key={oi}>
                              <button
                                type="button"
                                aria-disabled={isBad}
                                aria-describedby={isBad ? `kw-fb-${oi}` : undefined}
                                onClick={() => (isBad ? undefined : pick(choosing, oi))}
                                className={`press flex min-h-11 w-full items-start gap-2 rounded-[18px] border-2 px-4 py-3 text-left ${
                                  isBad ? "border-bad bg-paper text-ink-2" : "border-ink bg-paper hover:bg-sand"
                                }`}
                              >
                                {isBad ? (
                                  <span aria-hidden="true" className="mt-1 text-bad font-bold">
                                    ✕
                                  </span>
                                ) : null}
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[22px] leading-[2.1] [overflow-wrap:anywhere]">
                                    <Ruby text={o.ruby || o.ja} hide={!showRuby} />
                                  </span>
                                  {showVi ? <span className="block text-base text-ink-2">{o.vi}</span> : null}
                                </span>
                              </button>
                              {isBad ? (
                                <p id={`kw-fb-${oi}`} className="mt-1 px-2 text-base text-bad">
                                  <span className="font-bold">Chưa đúng. </span>
                                  {o.feedback_vi}
                                </p>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                      <p role="status" className="sr-only">
                        {lastFeedback && !lastFeedback.ok ? `Chưa đúng. ${lastFeedback.text}` : ""}
                      </p>
                    </Card>
                  );
                })()
              : null}

            {choosing === null && lastFeedback?.ok && lastU === shown - 1 ? (
              <Notice tone="success">{lastFeedback.text}</Notice>
            ) : null}

            {choosing === null && shown < turns.length ? (
              <Button className="self-end" size="lg" onClick={() => reveal(shown)}>
                Tiếp
                <span aria-hidden="true">→</span>
              </Button>
            ) : null}

            {finished ? (
              <Card tone="hero" className="mt-2" aria-label="Tổng kết">
                <h2 className="text-[24px] font-extrabold">Hoàn thành!</h2>
                <p className="mt-2 text-[20px] font-semibold">
                  Đúng ngay lần đầu: {firstTry}/{total} lượt
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button variant="onHero" onClick={restart}>
                    Luyện lại
                  </Button>
                  <Button href="/kaiwa" variant="secondary">
                    Về danh sách
                  </Button>
                </div>
              </Card>
            ) : null}
            <div id="kw-end" />
          </section>
        )}
      </div>
    </main>
  );
}
