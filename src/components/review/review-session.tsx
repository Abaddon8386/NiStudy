"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { grade, newCardState, type FsrsRating } from "@/lib/domain/fsrs";
import { formatInterval } from "@/lib/domain/interval";
import type { SessionCard } from "@/lib/domain/queue";
import { buildReview, cardStateFromJson, newId } from "@/lib/domain/review";
import { advance, currentCard, isFinished, startSession, summarize, type SessionState } from "@/lib/domain/session";
import { canResume } from "@/lib/domain/session-resume";
import { studyDate } from "@/lib/domain/study-day";
import { deviceTimeZone, loadTodaySession } from "@/lib/learning/api";
import { useCurrentUserId } from "@/components/auth/current-user";
import { dismissRejected, getOutbox, settleOutboxBeforeLoad, useOutboxFailing, usePendingCount, useRejectedCount, useUnpersistedCount } from "@/lib/learning/outbox";
import { deleteSnapshot, loadSnapshot, saveSnapshot } from "@/lib/offline/db";
import { useOnline } from "@/lib/offline/network-status";
import { ExitLink } from "@/ui/ExitLink";
import { NoVoiceHint } from "@/ui/NoVoiceHint";
import { speak, speechTextForCard, useAutoSpeak, useJapaneseVoice } from "@/lib/speech";
import { SaveCardButton } from "@/components/saved/save-card-button";
import { hintsFor } from "@/lib/domain/hints";
import { CardBack, CardFront, mainText } from "./card-faces";
import { KindBand, kindShadow } from "./kind-band";
import { flyDirection, roadStops, streakMilestone, type FlyDirection } from "./review-motion";
import "./review-v3.css";
import { ReviewSummary } from "./review-summary";
import { Notice } from "@/ui/Notice";
import { RejectedNotice } from "./rejected-notice";
import { ReviewEmpty } from "./review-empty";
import type { LevelOfferState } from "./level-up-offer";
import { ReviewStart } from "./review-start";
import { summarizeStart } from "./start-summary";
import { RatingButton } from "@/ui/RatingButton";
import { Button } from "@/ui/Button";
import { EmptyState } from "@/ui/EmptyState";
import { loadDashboard } from "@/lib/learning/dashboard";
import { pickComebackBatch, shouldOfferComeback } from "@/lib/domain/comeback";
import { milestoneToCelebrate, parseCelebrated, streakAfterSession } from "@/lib/domain/streak-milestones";
import { STREAK_MILESTONES_PREFIX } from "@/lib/offline/clear-local-data";
import { Loader } from "@/ui/Loader";

const RATING_LABELS: { rating: FsrsRating; label: string }[] = [
  { rating: 1, label: "Quên" },
  { rating: 2, label: "Khó nhớ" },
  { rating: 3, label: "Nhớ" },
  { rating: 4, label: "Dễ" },
];

type Load =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "offline" }
  // Màn "Hôm nay ôn": hàng chờ đã tải, chưa vào thẻ đầu (phiên khôi phục từ snapshot bỏ qua màn này).
  | { kind: "intro"; session: SessionState; userId?: string }
  | { kind: "ready"; session: SessionState };

const shell = "mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-4 pt-3 pb-6 lg:max-w-[640px] lg:px-0 lg:pt-6";

/** Nền washi toàn trang (chế độ tập trung không có khung app), nội dung trong cột giữa. */
function Page({ children, busy = false }: { children: ReactNode; busy?: boolean }) {
  return (
    <div className="rv-stage min-h-dvh w-full">
      <main id="noi-dung" tabIndex={-1} aria-busy={busy || undefined} className={shell}>
        {children}
      </main>
    </div>
  );
}

/** Thẻ vừa chấm đang bay đi (trang trí, 120ms). */
interface Fly {
  id: number;
  dir: FlyDirection;
  text: string;
  shadow: string;
}
const OFFLINE_MESSAGE =
  "Không có mạng. Không tải được thẻ mới; các lượt đã chấm sẽ được gửi khi có mạng.";
const primaryBtn =
  "inline-flex min-h-14 items-center justify-center rounded-full bg-ink px-8 text-[18px] font-bold text-paper";

export function ReviewSession() {
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [flipped, setFlipped] = useState(false);
  const [hintsShown, setHintsShown] = useState(0);
  const [previews, setPreviews] = useState<Record<FsrsRating, string> | null>(null);
  const sessionId = useRef<string>("");
  // Người dùng của phiên này, lấy từ AuthGuard lúc start (có cả khi offline mà token đã hết hạn, CODE-01).
  const guardUserId = useCurrentUserId();
  const owner = useRef<string | null>(null);
  const studyDay = useRef<string>("");
  const busy = useRef(false);
  // Chuỗi ghi/xóa snapshot nền: "Ôn tiếp" chờ chuỗi này xong để không khôi phục snapshot cũ của phiên vừa xong.
  const snapOps = useRef<Promise<unknown>>(Promise.resolve());
  const [gradeError, setGradeError] = useState(false);
  const flipBtn = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const pending = usePendingCount();
  const online = useOnline();
  const failing = useOutboxFailing();
  const unpersisted = useUnpersistedCount();
  const rejected = useRejectedCount();
  const [fly, setFly] = useState<Fly | null>(null);
  const flyId = useRef(0);
  const [streak, setStreak] = useState<{ id: number; n: number } | null>(null);
  // Phiên "ôn bớt" (chỉ 30 thẻ cũ): cuối phiên có nút "Ôn tiếp". Lưu trong snapshot; ref để các lượt chấm sau ghi đúng cờ.
  const [limited, setLimitedState] = useState(false);
  const limitedRef = useRef(false);
  const setLimited = useCallback((v: boolean) => {
    limitedRef.current = v;
    setLimitedState(v);
  }, []);
  const [milestone, setMilestone] = useState<number | null>(null);
  // Cấp hồ sơ + đã hết thẻ mới chưa (FR-06). Chỉ có khi hàng chờ vừa tải; phiên khôi phục từ snapshot thì null (không đề nghị).
  const [levelOffer, setLevelOffer] = useState<LevelOfferState | null>(null);

  const start = useCallback(async () => {
    setLoad({ kind: "loading" });
    setFlipped(false);
    setLimited(false);
    setMilestone(null);
    setLevelOffer(null);
    const today = studyDate(new Date(), deviceTimeZone());
    const userId = guardUserId ?? undefined;
    owner.current = guardUserId;
    // Tiếp tục phiên đã lưu (cùng tài khoản, cùng ngày học, chưa xong), kể cả khi offline (FR-28).
    if (userId) {
      try {
        await Promise.race([snapOps.current, new Promise((r) => setTimeout(r, 3000))]);
        const snap = await loadSnapshot(userId);
        if (canResume(snap, userId, today)) {
          sessionId.current = snap.sessionId;
          studyDay.current = snap.studyDate;
          setLimited(snap.limited === true);
          setLoad({ kind: "ready", session: snap.state });
          return;
        }
        if (snap) await deleteSnapshot(userId); // khác ngày hoặc đã xong: bỏ
      } catch (e) {
        console.warn("review: không đọc được phiên đã lưu", e);
      }
    }
    if (!navigator.onLine) {
      setLoad({ kind: "offline" });
      return;
    }
    sessionId.current = newId();
    studyDay.current = today;
    // Còn lượt chưa gửi thì chờ gửi nốt (tối đa 3 giây) để thẻ vừa ôn không quay lại như đến hạn.
    await settleOutboxBeforeLoad();
    const r = await loadTodaySession();
    if (!r.ok) {
      setLoad({ kind: navigator.onLine ? "error" : "offline" });
      return;
    }
    const session = startSession(r.cards);
    setLevelOffer({ level: r.level, exhausted: r.levelExhausted });
    // Hết thẻ thì vào thẳng màn "hết thẻ"; còn thẻ thì cho xem tóm tắt rồi mới bắt đầu.
    setLoad(r.cards.length > 0 ? { kind: "intro", session, userId } : { kind: "ready", session });
  }, [guardUserId, setLimited]);

  // Bấm "Bắt đầu ôn": thẻ đầu hiện ngay; snapshot ghi nền sau đó (khôi phục phiên FR-28 không đổi).
  const begin = useCallback((limit = false) => {
    if (load.kind !== "intro") return;
    const { userId } = load;
    // "Ôn bớt": chỉ lọc hàng chờ đã tải; danh sách đã chọn nằm trong snapshot nên khôi phục giữ đúng.
    const s0 = limit ? startSession(pickComebackBatch(load.session.cards)) : load.session;
    setLimited(limit);
    setLoad({ kind: "ready", session: s0 });
    if (userId) {
      saveSnapshot({ userId, sessionId: sessionId.current, studyDate: studyDay.current, state: s0, limited: limit }).catch((e) =>
        console.warn("review: không lưu được phiên", e),
      );
    }
  }, [load, setLimited]);

  useEffect(() => {
    // Tải dữ liệu khi vào trang.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void start();
  }, [start]);

  const session = load.kind === "ready" ? load.session : null;
  const card: SessionCard | null = session ? currentCard(session) : null;
  const cardKey = session ? session.index : -1;

  // Khoảng ôn kế tiếp cho 4 mức (ts-fsrs), tính khi thẻ mới hiện; không bắt buộc nên lỗi thì bỏ qua.
  useEffect(() => {
    if (!card) return;
    let cancelled = false;
    const now = new Date();
    const before = card.state ? cardStateFromJson(card.state) : newCardState(now);
    Promise.all(([1, 2, 3, 4] as const).map((r) => grade(before, r, now)))
      .then((res) => {
        if (cancelled) return;
        setPreviews({
          1: formatInterval(now, res[0].state.due),
          2: formatInterval(now, res[1].state.due),
          3: formatInterval(now, res[2].state.due),
          4: formatInterval(now, res[3].state.due),
        });
      })
      .catch(() => {
        if (!cancelled) setPreviews(null);
      });
    return () => {
      cancelled = true;
    };
    // Chỉ tính lại khi đổi thẻ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardKey]);

  useEffect(() => {
    if (flipped) backRef.current?.focus();
    else flipBtn.current?.focus();
  }, [flipped, cardKey]);

  const { status: voiceStatus, voice } = useJapaneseVoice();
  const [autoSpeak] = useAutoSpeak();

  // Tự phát gọi ngay trong thao tác bấm/phím lật (iOS chỉ cho phát trong cử chỉ người dùng); không chờ gì.
  const flip = useCallback(() => {
    setFlipped(true);
    if (autoSpeak && voiceStatus === "ready" && card) {
      const text = speechTextForCard(card);
      if (text) speak(text, voice);
    }
  }, [autoSpeak, voiceStatus, voice, card]);

  const hintTotal = card ? hintsFor(card).length : 0;
  const revealHint = useCallback(() => setHintsShown((n) => Math.min(n + 1, hintTotal)), [hintTotal]);

  const onGrade = useCallback(
    async (rating: FsrsRating) => {
      if (busy.current || load.kind !== "ready") return;
      const c = currentCard(load.session);
      if (!c) return;
      busy.current = true;
      setGradeError(false);
      try {
        const userId = owner.current;
        if (!userId) {
          setGradeError(true);
          return;
        }
        // Tính lịch ngay trên thiết bị, không chờ mạng (NFR-03).
        const { payload } = await buildReview({
          cardId: c.card.id,
          stateBefore: c.state ? cardStateFromJson(c.state) : null,
          rating,
          now: new Date(),
          sessionId: sessionId.current,
          timeZone: deviceTimeZone(),
        });
        // Ghi IndexedDB trong nền (không chặn thẻ kế); snapshot chỉ ghi sau khi lượt ôn đã có bản bền (FR-27, FR-28).
        const persisted = getOutbox().enqueue(payload, userId);
        const next = advance(load.session, rating, payload.state_after);
        const day = studyDay.current;
        const sid = sessionId.current;
        const lim = limitedRef.current;
        snapOps.current = snapOps.current.then(() =>
          persisted
            .then(() =>
              isFinished(next)
                ? deleteSnapshot(userId)
                : saveSnapshot({ userId, sessionId: sid, studyDate: day, state: next, limited: lim }),
            )
            .catch((e) => console.warn("review: không lưu được phiên", e)),
        );
        setPreviews(null);
        setFlipped(false);
        setHintsShown(0);
        setFly({ id: ++flyId.current, dir: flyDirection(rating), text: mainText(c), shadow: kindShadow(c) });
        const m = isFinished(next) ? null : streakMilestone(next.results);
        if (m) setStreak({ id: flyId.current, n: m });
        setLoad({ kind: "ready", session: next });
      } catch (e) {
        // Lỗi bất ngờ (đọc phiên, tính lịch...): báo ngắn, không kẹt nút chấm; thẻ giữ nguyên để chấm lại.
        console.warn("review: không chấm được thẻ", e);
        setGradeError(true);
      } finally {
        busy.current = false;
      }
    },
    [load],
  );

  // Phím tắt: Space lật, 1 đến 4 chấm (NFR-06).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !card) return;
      // Đang gõ bằng IME hoặc có hộp thoại modal mở: không tác động thẻ phía sau.
      if (e.isComposing || document.querySelector("dialog[open]")) return;
      const t = e.target as HTMLElement | null;
      if (e.key === " ") {
        // Nút đang focus tự xử lý Space (click); chỉ xử lý khi focus ở nơi khác.
        if (t?.closest("button, a, input, select, textarea")) return;
        e.preventDefault();
        if (!flipped) flip();
      } else if ((e.key === "h" || e.key === "H") && !flipped && !e.repeat) {
        if (t?.closest("input, select, textarea, [contenteditable]")) return;
        e.preventDefault();
        revealHint();
      } else if (flipped && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        void onGrade(Number(e.key) as FsrsRating);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, flipped, flip, onGrade, revealHint]);

  // Chỉ cảnh báo khi đóng/tải lại tab nếu còn lượt chưa gửi VÀ chưa có bản bền (IndexedDB lỗi/không dùng được).
  useEffect(() => {
    if (unpersisted === 0) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [unpersisted]);

  // Màn bắt đầu: Enter hoặc Space bắt đầu khi focus không ở nút/liên kết (nút đang focus tự xử lý).
  const isIntro = load.kind === "intro";
  const comebackOffered = load.kind === "intro" && shouldOfferComeback(load.session.cards);
  useEffect(() => {
    if (!isIntro) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.key !== "Enter" && e.key !== " ") return;
      if ((e.target as HTMLElement | null)?.closest("button, a, input, select, textarea")) return;
      e.preventDefault();
      begin(comebackOffered);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isIntro, begin, comebackOffered]);

  // Có mạng lại khi đang ở màn "không có mạng" (chưa có phiên): tự thử tải lại (FR-26).
  const isOffline = load.kind === "offline";
  useEffect(() => {
    if (!isOffline) return;
    const retry = () => void start();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [isOffline, start]);

  // Nhãn "連続 N" tự ẩn sau 1,2 giây (không chặn gì; chỉ là trang trí).
  useEffect(() => {
    if (!streak) return;
    const t = setTimeout(() => setStreak(null), 1200);
    return () => clearTimeout(t);
  }, [streak]);

  const summary = useMemo(() => (session ? summarize(session.results) : null), [session]);
  const introCards = load.kind === "intro" ? load.session.cards : null;
  // Trung vị giây/thẻ 7 ngày từ get_dashboard (đã có sẵn), tải nền khi ở màn bắt đầu; chưa có thì dùng mặc định.
  const [medianSeconds, setMedianSeconds] = useState<number | null>(null);
  const inIntro = load.kind === "intro";
  useEffect(() => {
    if (!inIntro) return;
    let cancelled = false;
    void loadDashboard().then((r) => {
      if (!cancelled && r.ok) setMedianSeconds(r.data.medianSeconds);
    });
    return () => {
      cancelled = true;
    };
  }, [inIntro]);
  // Cuối phiên: chuỗi ngày sau phiên này chạm mốc lần đầu thì ăn mừng (không chen vào luồng chấm).
  // Chỉ khi mọi lượt đã được máy chủ nhận (không còn chờ gửi, không bị từ chối): chuỗi mới chắc đã tăng, và cờ đã ăn mừng mới đáng ghi.
  const finishedWithResults =
    session !== null && isFinished(session) && session.results.length > 0 && pending === 0 && rejected === 0;
  useEffect(() => {
    const uid = owner.current;
    if (!finishedWithResults || !uid) return;
    let cancelled = false;
    void loadDashboard().then((r) => {
      if (cancelled || !r.ok) return;
      try {
        const key = `${STREAK_MILESTONES_PREFIX}${uid}`;
        const done = parseCelebrated(localStorage.getItem(key));
        const m = milestoneToCelebrate(streakAfterSession(r.data.streak, r.data.studiedToday), done);
        if (m === null) return;
        localStorage.setItem(key, JSON.stringify([...done, m]));
        setMilestone(m);
      } catch {
        /* localStorage không dùng được: bỏ qua, không ăn mừng */
      }
    });
    return () => {
      cancelled = true;
    };
  }, [finishedWithResults]);

  // Mẫu số tăng (Quên xếp thẻ lại cuối phiên): báo nhẹ ≤2s, kèm vùng đọc cho trình đọc màn hình. Không đổi bố cục (badge absolute).
  const liveTotal = load.kind === "ready" ? load.session.cards.length : 0;
  const prevTotal = useRef(0);
  const [requeueNoteRaw, setRequeueNote] = useState(false);
  // Phiên mới/làm lại (liveTotal về 0) thì bỏ nhãn dù timer chưa chạy xong; cleanup cũng xóa cờ.
  const requeueNote = requeueNoteRaw && liveTotal > 0;
  useEffect(() => {
    const prev = prevTotal.current;
    prevTotal.current = liveTotal;
    if (prev === 0 || liveTotal <= prev) return;
    setRequeueNote(true);
    const t = window.setTimeout(() => setRequeueNote(false), 2000);
    return () => {
      window.clearTimeout(t);
      setRequeueNote(false);
    };
  }, [liveTotal]);

  const startSummary = useMemo(
    () => (introCards ? summarizeStart(introCards, medianSeconds) : null),
    [introCards, medianSeconds],
  );

  if (load.kind === "loading") {
    return (
      <Page busy>
        <h1 className="sr-only">Phiên ôn</h1>
        <Loader className="my-auto" />
      </Page>
    );
  }

  if (load.kind === "offline") {
    return (
      <Page>
        <h1 className="sr-only">Phiên ôn</h1>
        <div className="my-auto text-center">
          <p role="status" className="text-[20px] leading-snug">
            {OFFLINE_MESSAGE}
          </p>
          <button type="button" onClick={() => void start()} className={`mt-4 ${primaryBtn}`}>
            Thử lại
          </button>
          <p className="mt-4">
            <Link href="/" className="inline-flex min-h-11 items-center text-base underline underline-offset-4">
              Về trang chính
            </Link>
          </p>
        </div>
      </Page>
    );
  }

  if (load.kind === "error") {
    return (
      <Page>
        <h1 className="sr-only">Phiên ôn</h1>
        <div className="my-auto" role="alert">
          <EmptyState
            scene="on-tap"
            title="Chưa tải được thẻ hôm nay."
            body="Có thể do mạng chập chờn. Bạn thử lại nhé."
            action={
              <div className="flex flex-wrap gap-3">
                <Button variant="lift" size="lg" onClick={() => void start()}>
                  Thử lại
                </Button>
                <Button href="/" variant="secondary" size="lg">
                  Về trang chính
                </Button>
              </div>
            }
          />
        </div>
      </Page>
    );
  }

  if (load.kind === "intro" && startSummary) {
    return (
      <Page>
        <ReviewStart summary={startSummary} onStart={begin} comeback={comebackOffered} levelOffer={levelOffer} />
      </Page>
    );
  }

  const s = load.session;
  if (s.cards.length === 0) return <ReviewEmpty levelOffer={levelOffer} />;

  if (isFinished(s) || !card || !summary) {
    return (
      <ReviewSummary
        summary={summary ?? summarize([])}
        pending={pending}
        rejected={rejected}
        onDismissRejected={dismissRejected}
        milestone={milestone}
        levelOffer={levelOffer}
        onContinue={limited ? () => void start() : undefined}
      />
    );
  }

  const total = s.cards.length;
  const face = "flip-face rv-face flex flex-col overflow-hidden rounded-[32px] border-2 border-ink bg-paper";
  const body = "flex flex-1 flex-col p-6 lg:p-10";
  const pct = (s.index / total) * 100;
  return (
    <Page>
      <h1 className="sr-only">Phiên ôn</h1>
      <div role="status" data-testid="network-banner">
        {!online || failing ? (
          <Notice tone="warn" role="status" className="mb-2">
            {online
              ? "Chưa kết nối được máy chủ. Bạn vẫn ôn tiếp được; các lượt đã chấm được lưu trên máy và sẽ tự gửi khi có mạng."
              : "Mất kết nối mạng. Bạn vẫn ôn tiếp được; các lượt đã chấm được lưu trên máy và sẽ tự gửi khi có mạng."}
          </Notice>
        ) : null}
      </div>
      {gradeError ? (
        <Notice tone="error" role="alert" className="mb-2">
          Chưa ghi được lượt chấm này. Hãy bấm chấm lại.
        </Notice>
      ) : null}
      <RejectedNotice count={rejected} onDismiss={dismissRejected} className="mb-2" />
      <header className="relative flex items-center gap-3">
        <ExitLink compact />
        <div
          role="progressbar"
          aria-label="Tiến độ phiên ôn"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={s.index}
          className="rv-road min-w-0 flex-1"
        >
          <div className="rv-road-fill" style={{ clipPath: `inset(0 ${100 - pct}% 0 0 round 9999px)` }} />
          {roadStops(total).map((p) => (
            <span key={p} aria-hidden="true" className="rv-road-stop" data-done={p <= pct ? "" : undefined} style={{ left: `${p}%` }} />
          ))}
          <span aria-hidden="true" className="rv-road-track" style={{ transform: `translateX(${pct}%)` }}>
            <span className="rv-road-walker" />
          </span>
        </div>
        <NoVoiceHint variant="compact" />
        <p aria-live="polite" className="min-w-14 text-right text-base font-bold tabular-nums">
          <span className="sr-only">Thẻ </span>
          {s.index + 1} / {total}
        </p>
        {requeueNote ? (
          <p
            aria-hidden="true"
            data-testid="requeue-note"
            className="pointer-events-none absolute top-full right-0 z-40 mt-1 rounded-lg border-2 border-ink bg-marker px-2.5 py-0.5 text-[14px] leading-snug font-bold text-ink"
          >
            +1 · Thẻ này sẽ quay lại cuối phiên
          </p>
        ) : null}
      </header>
      <p role="status" data-testid="requeue-live" className="sr-only">
        {requeueNote ? "Thẻ này sẽ quay lại cuối phiên, thêm 1 thẻ." : ""}
      </p>

      <div
        className="relative mt-5 flex min-h-[420px] flex-1 flex-col lg:min-h-[480px] lg:flex-none"
        style={{ "--slab-shadow": kindShadow(card) } as CSSProperties}
      >
        {card.isNew ? (
          <span className="absolute top-2 right-4 z-20 rounded-lg bg-paper px-2 py-0.5 text-[14px] font-bold text-ink lg:right-6">
            Thẻ mới
          </span>
        ) : null}
        {streak ? (
          <span
            key={`streak-${streak.id}`}
            aria-hidden="true"
            lang="ja"
            data-testid="streak-badge"
            className="rv-streak absolute -top-3 left-4 z-40 rounded-lg border-2 border-ink bg-marker px-2.5 py-0.5 font-kanji text-[18px] leading-tight font-semibold text-ink lg:left-6"
          >
            連続 {streak.n}
          </span>
        ) : null}
        <div key={`card-${cardKey}`} className="flip-card card-in relative z-10 flex-1">
          <div className="flip-inner" data-flipped={flipped}>
            <div className={face} data-active={!flipped} inert={flipped} aria-hidden={flipped}>
              <KindBand card={card} />
              <div className={body}>
                <CardFront card={card} flipRef={flipBtn} onFlip={flip} hintsShown={hintsShown} onHint={revealHint} />
              </div>
            </div>
            <div
              ref={backRef}
              tabIndex={-1}
              role="group"
              aria-label="Mặt sau của thẻ"
              className={`${face} flip-back focus-visible:outline-none!`}
              data-active={flipped}
              inert={!flipped}
              aria-hidden={!flipped}
            >
              <KindBand card={card} />
              <div className={body}>
                <SaveCardButton card={card} />
                <CardBack card={card} hintsUsed={hintsShown} />
              </div>
            </div>
          </div>
        </div>
        {fly ? (
          <div
            key={`fly-${fly.id}`}
            aria-hidden="true"
            className="rv-ghost"
            data-dir={fly.dir}
            data-text={fly.text}
            style={{ "--slab-shadow": fly.shadow } as CSSProperties}
            onAnimationEnd={() => setFly((f) => (f && f.id === fly.id ? null : f))}
          />
        ) : null}
      </div>

      {/* Dưới lg: sau khi lật, hàng nút chấm dính đáy màn hình (nền + viền trên) để luôn thấy; nội dung thẻ cuộn phía trên (UI-02). */}
      <div
        data-testid="rating-bar"
        className={`mt-5 min-h-[152px] sm:min-h-[74px] ${
          flipped
            ? "max-lg:sticky max-lg:bottom-0 max-lg:z-30 max-lg:-mx-4 max-lg:border-t max-lg:border-hair max-lg:bg-washi max-lg:px-4 max-lg:pt-3 max-lg:pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
            : ""
        }`}
      >
        {flipped ? (
          <div className="rating-in grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-4">
            {RATING_LABELS.map(({ rating, label }) => (
              <RatingButton
                key={rating}
                rating={rating}
                label={label}
                interval={previews ? previews[rating] : null}
                onClick={() => void onGrade(rating)}
              />
            ))}
          </div>
        ) : null}
      </div>
      <p className="mt-3 hidden text-center text-[14px] text-ink-2 [@media(min-width:768px)_and_(hover:hover)_and_(pointer:fine)]:block" data-testid="shortcut-hint">
        Phím tắt: <kbd className="font-sans font-bold">Space</kbd> lật thẻ · <kbd className="font-sans font-bold">H</kbd> gợi ý ·{" "}
        <kbd className="font-sans font-bold">1</kbd>{" "}
        Quên · <kbd className="font-sans font-bold">2</kbd> Khó nhớ · <kbd className="font-sans font-bold">3</kbd> Nhớ ·{" "}
        <kbd className="font-sans font-bold">4</kbd> Dễ
      </p>
    </Page>
  );
}
