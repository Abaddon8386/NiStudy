"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fetchProfile } from "@/lib/profile/settings";
import {
  addHistory,
  browserStorage,
  buildMockTest,
  buildPracticeTest,
  clearProgress,
  isExpired,
  loadHistory,
  loadProgress,
  newSeed,
  saveProgress,
  scoreMockTest,
  signatureMatches,
  testSignature,
  type Answers,
  type HistoryEntry,
  type MockLevel,
  type MockProgress,
  type MockSource,
  type MockTest,
  type SectionId,
} from "@/lib/mock-test";
import { loadMockSource } from "@/lib/mock-test/load";
import { Button } from "@/ui/Button";
import { Notice } from "@/ui/Notice";
import { PracticeView } from "./practice-view";
import { recordMockMistakes } from "./record-mistakes";
import { ResultView } from "./result-view";
import { StartScreen, type PlanState } from "./start-screen";
import { TestView, type FinishPayload } from "./test-view";

type Phase =
  | { k: "boot" }
  | { k: "start" }
  | { k: "taking"; test: MockTest; progress: MockProgress }
  | { k: "result"; test: MockTest; answers: Answers; timedOut: boolean }
  | { k: "practice"; test: MockTest; section: SectionId }
  | { k: "error"; retry: () => void; discard?: () => void };

const CHANGED_NOTICE = "Đề đã thay đổi do cập nhật nội dung, bài đang làm không mở lại được. Bạn có thể làm đề mới.";
const NO_REVIEW_NOTICE = "Không xem lại chi tiết được vì nội dung đã cập nhật.";

const shell = "mx-auto flex min-h-dvh w-full max-w-[640px] flex-col justify-center px-4 py-10";

export function MockTestApp() {
  const [phase, setPhase] = useState<Phase>({ k: "boot" });
  const [userId, setUserId] = useState("local");
  const [level, setLevel] = useState<MockLevel>("N5");
  const [plan, setPlan] = useState<PlanState>({ status: "loading" });
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [starting, setStarting] = useState(false);
  /** Thông báo trên màn bắt đầu (đề đổi do cập nhật nội dung, không xem lại chi tiết được). */
  const [notice, setNotice] = useState<string | null>(null);
  const sources = useRef(new Map<MockLevel, MockSource>());
  const uid = useRef("local");

  const source = useCallback(async (l: MockLevel): Promise<MockSource> => {
    const cached = sources.current.get(l);
    if (cached) return cached;
    const s = await loadMockSource(l);
    sources.current.set(l, s);
    return s;
  }, []);

  /** Kết thúc bài: chấm, ghi lịch sử, xóa bài đang làm dở. */
  const finalize = useCallback((test: MockTest, progress: MockProgress, p: FinishPayload) => {
    const score = scoreMockTest(test, p.answers);
    const st = browserStorage();
    const next = addHistory(st, uid.current, {
      level: test.level,
      seed: test.seed,
      startedAt: progress.startedAt,
      finishedAt: Date.now(),
      answers: p.answers,
      plays: p.plays,
      correct: score.correct,
      total: score.total,
      timedOut: p.timedOut,
      sections: score.sections.map((s) => ({ id: s.id, correct: s.correct, total: s.total })),
      sig: testSignature(test),
    });
    clearProgress(st, uid.current);
    // Cùng nguồn userId với lịch sử; "local" (chưa biết người dùng) thì không ghi.
    recordMockMistakes(uid.current === "local" ? null : uid.current, test, p.answers);
    setHistory(next);
    setPhase({ k: "result", test, answers: p.answers, timedOut: p.timedOut });
  }, []);

  // Khởi động: biết người dùng, mở lại bài đang làm dở nếu có.
  useEffect(() => {
    let alive = true;
    async function boot() {
      let id = "local";
      try {
        id = (await createClient().auth.getSession()).data.session?.user.id ?? "local";
      } catch {
        /* dùng khóa tạm */
      }
      if (!alive) return;
      uid.current = id;
      setUserId(id);
      const st = browserStorage();
      setHistory(loadHistory(st, id));
      const saved = loadProgress(st, id);
      if (saved) {
        setLevel(saved.level);
        try {
          const test = buildMockTest(saved.level, saved.seed, await source(saved.level));
          if (!alive) return;
          if (!signatureMatches(saved.sig, test)) {
            // Nội dung đã cập nhật: đề dựng lại khác đề đã làm, không gán đáp án cũ cho câu khác.
            clearProgress(st, id);
            setNotice(CHANGED_NOTICE);
            setPhase({ k: "start" });
            return;
          }
          if (isExpired(saved.startedAt, Date.now())) finalize(test, saved, { answers: saved.answers, plays: saved.plays, timedOut: true });
          else setPhase({ k: "taking", test, progress: saved });
        } catch {
          if (!alive) return;
          setPhase({
            k: "error",
            retry: () => window.location.reload(),
            discard: () => {
              clearProgress(st, id);
              window.location.reload();
            },
          });
        }
        return;
      }
      const prof = await fetchProfile().catch(() => null);
      if (!alive) return;
      if (prof?.ok && (prof.data.profile.level === "N5" || prof.data.profile.level === "N4")) setLevel(prof.data.profile.level);
      setPhase({ k: "start" });
    }
    void boot();
    return () => {
      alive = false;
    };
  }, [source, finalize]);

  // Màn bắt đầu: tải nội dung của cấp đang chọn để báo cấu trúc thật và cảnh báo thiếu.
  const [planTick, setPlanTick] = useState(0);
  useEffect(() => {
    if (phase.k !== "start") return;
    let alive = true;
    // Tải nội dung khi đổi cấp.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlan({ status: "loading" });
    source(level)
      .then((s) => {
        if (alive) setPlan({ status: "ready", test: buildMockTest(level, "xem-truoc", s) });
      })
      .catch(() => {
        if (alive) setPlan({ status: "error" });
      });
    return () => {
      alive = false;
    };
  }, [phase.k, level, source, planTick]);

  /** Dựng đề mới theo seed mới và vào làm bài ngay. */
  async function begin(l: MockLevel) {
    const test = buildMockTest(l, newSeed(), await source(l));
    const progress: MockProgress = { v: 1, level: l, seed: test.seed, startedAt: Date.now(), answers: {}, plays: {}, section: 0, sig: testSignature(test) };
    saveProgress(browserStorage(), uid.current, progress);
    setPhase({ k: "taking", test, progress });
  }

  async function start() {
    setStarting(true);
    try {
      await begin(level);
    } catch {
      setPlan({ status: "error" });
    } finally {
      setStarting(false);
    }
  }

  /** Bài luyện phần yếu: seed mới, không ghi lịch sử. Trả false khi không dựng được (mất mạng, phần không có câu). */
  async function practice(l: MockLevel, section: SectionId): Promise<boolean> {
    try {
      const test = buildPracticeTest(l, newSeed(), await source(l), section);
      if (test.sections[0].questions.length === 0) return false;
      setPhase({ k: "practice", test, section });
      return true;
    } catch {
      return false;
    }
  }

  async function review(e: HistoryEntry) {
    try {
      const test = buildMockTest(e.level, e.seed, await source(e.level));
      if (!signatureMatches(e.sig, test)) {
        setNotice(`${NO_REVIEW_NOTICE} Điểm đã lưu: ${e.correct}/${e.total} câu đúng.`);
        return;
      }
      setNotice(null);
      setPhase({ k: "result", test, answers: e.answers, timedOut: e.timedOut });
    } catch {
      setPlan({ status: "error" });
    }
  }

  if (phase.k === "boot") {
    return (
      <main id="noi-dung" tabIndex={-1} className={shell} aria-busy="true">
        <h1 className="sr-only">Thi thử</h1>
        <p role="status" className="text-center text-base text-ink-2">
          Đang chuẩn bị…
        </p>
      </main>
    );
  }

  if (phase.k === "error") {
    return (
      <main id="noi-dung" tabIndex={-1} className={shell}>
        <h1 className="sr-only">Thi thử</h1>
        <Notice tone="error">Chưa mở lại được bài đang làm dở, cần kết nối mạng. Bài làm vẫn được giữ trên thiết bị.</Notice>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={phase.retry}>Thử lại</Button>
          {phase.discard ? (
            <Button variant="secondary" onClick={phase.discard}>
              Bỏ bài đang làm
            </Button>
          ) : null}
        </div>
      </main>
    );
  }

  if (phase.k === "taking") {
    const { test, progress } = phase;
    return <TestView key={test.seed} test={test} initial={progress} userId={userId} onFinish={(p) => finalize(test, progress, p)} />;
  }

  if (phase.k === "practice") {
    const { test, section } = phase;
    return (
      <PracticeView
        key={test.seed}
        test={test}
        onAgain={() => void practice(test.level, section)}
        onBack={() => {
          setNotice(null);
          setPhase({ k: "start" });
        }}
      />
    );
  }

  if (phase.k === "result") {
    return (
      <ResultView
        onPractice={(s) => practice(phase.test.level, s)}
        test={phase.test}
        answers={phase.answers}
        timedOut={phase.timedOut}
        onNew={() => {
          setLevel(phase.test.level);
          setNotice(null);
          void begin(phase.test.level).catch(() => setPhase({ k: "start" }));
        }}
        onBack={() => setPhase({ k: "start" })}
      />
    );
  }

  return (
    <StartScreen
      level={level}
      onLevel={setLevel}
      plan={plan}
      onRetryPlan={() => setPlanTick((n) => n + 1)}
      onStart={() => void start()}
      starting={starting}
      history={history}
      onReview={(e) => void review(e)}
      notice={notice}
    />
  );
}
