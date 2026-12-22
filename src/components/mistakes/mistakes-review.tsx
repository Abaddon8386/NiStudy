"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Cloze } from "@/components/grammar/cloze";
import { useCurrentUserId } from "@/components/auth/current-user";
import { browserStorage } from "@/lib/mock-test/storage";
import { loadMistakes, pickSession, recordReview, saveMistakes, type Mistake } from "@/lib/mistakes";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { EmptyState } from "@/ui/EmptyState";
import { ExitLink } from "@/ui/ExitLink";
import { Ruby } from "@/ui/Ruby";
import { ChoiceRunner, type ChoiceView } from "./choice-runner";

type Phase =
  | { k: "loading" }
  | { k: "empty" }
  | { k: "run"; items: Mistake[] }
  | { k: "done"; removed: number; correct: number; total: number; remaining: number };

const shell = "mx-auto flex min-h-dvh w-full max-w-[640px] flex-col px-4 pt-3 pb-8 lg:pt-6";

function Stem({ m, answered }: { m: Mistake; answered: boolean }) {
  switch (m.stemKind) {
    case "ja":
      return (
        <>
          <p lang="ja" className="font-jp text-[36px] leading-[1.4] font-bold [overflow-wrap:anywhere]">
            {m.stem}
          </p>
          {m.stemNote ? (
            <p lang="ja" className="font-jp text-[20px] leading-[1.4] text-ink-2">
              {m.stemNote}
            </p>
          ) : null}
        </>
      );
    case "vi":
      return <p className="text-[28px] leading-[1.25] font-extrabold [overflow-wrap:anywhere]">{m.stem}</p>;
    case "cloze":
      return (
        <>
          <p className="text-[24px] leading-[2.1] [overflow-wrap:anywhere]">
            {answered && m.fill ? (
              <Cloze prompt={m.stem} fill={m.fill.replace(/\[[^\]]*\]/g, "")} fillMarkup={m.fill.includes("[") ? m.fill : undefined} />
            ) : (
              <Cloze prompt={m.stem} />
            )}
          </p>
          {m.stemNote ? <p className="text-base leading-normal text-ink-2">{m.stemNote}</p> : null}
        </>
      );
    default:
      return (
        <p className="text-[22px] leading-[2.1] [overflow-wrap:anywhere]">
          <Ruby text={m.stem} />
        </p>
      );
  }
}

function view(m: Mistake, answered: boolean): ChoiceView {
  return {
    instruction: m.instruction,
    stem: <Stem m={m} answered={answered} />,
    options: m.options,
    optionsLang: m.optionsLang,
    correct: m.correct,
    explain: m.explain,
    translation: m.translation,
    above: m.context ? (
      <Card tone="sand" data-testid="mistake-context">
        <p className="text-[20px] leading-[2.1] [overflow-wrap:anywhere] whitespace-pre-line">
          <Ruby text={m.context} />
        </p>
      </Card>
    ) : undefined,
    extra: (
      <Link href={m.href} className="inline-flex min-h-11 items-center self-start text-base font-medium underline underline-offset-4">
        {m.hrefLabel}
      </Link>
    ),
  };
}

/** Ôn lại câu sai: tối đa 10 câu mỗi lượt, đúng 2 lần liên tiếp thì gỡ khỏi danh sách. Chỉ localStorage, không XP, không FSRS. */
export function MistakesReview() {
  const userId = useCurrentUserId();
  const [phase, setPhase] = useState<Phase>({ k: "loading" });
  const removed = useRef(0);

  const start = useCallback(() => {
    if (!userId) return;
    const list = loadMistakes(browserStorage(), userId);
    removed.current = 0;
    setPhase(list.length === 0 ? { k: "empty" } : { k: "run", items: pickSession(list) });
  }, [userId]);

  useEffect(() => {
    // Đọc danh sách cục bộ khi biết người dùng.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    start();
  }, [start]);

  const onAnswer = useCallback(
    (m: Mistake, correct: boolean) => {
      if (!userId) return;
      const st = browserStorage();
      const r = recordReview(loadMistakes(st, userId), m.id, correct, Date.now());
      saveMistakes(st, userId, r.list);
      if (r.removed) removed.current += 1;
    },
    [userId],
  );

  const onDone = useCallback(
    (results: boolean[]) => {
      const remaining = userId ? loadMistakes(browserStorage(), userId).length : 0;
      setPhase({ k: "done", removed: removed.current, correct: results.filter(Boolean).length, total: results.length, remaining });
    },
    [userId],
  );

  if (phase.k === "loading") {
    return (
      <main id="noi-dung" tabIndex={-1} className={shell} aria-busy="true">
        <h1 className="sr-only">Ôn lại câu sai</h1>
        <p role="status" className="my-auto text-center text-base text-ink-2">
          Đang chuẩn bị…
        </p>
      </main>
    );
  }

  if (phase.k === "empty") {
    return (
      <main id="noi-dung" tabIndex={-1} className={shell}>
        <header>
          <ExitLink href="/trac-nghiem" />
        </header>
        <h1 className="sr-only">Ôn lại câu sai</h1>
        <div className="my-auto py-4" data-testid="mistakes-empty">
          <EmptyState
            scene="trac-nghiem"
            title="Chưa có câu sai nào để ôn"
            body="Câu bạn trả lời sai trong trắc nghiệm, luyện tập ngữ pháp và thi thử sẽ được giữ ở đây để ôn lại."
            action={
              <Button href="/trac-nghiem" variant="lift" size="lg">
                Về Kiểm tra
              </Button>
            }
          />
        </div>
      </main>
    );
  }

  if (phase.k === "done") {
    return (
      <main id="noi-dung" tabIndex={-1} className={shell}>
        <div className="my-auto py-4">
          <Card tone="slab" className="flex flex-col gap-3 [--slab-shadow:var(--seal)]">
            <h1 className="text-[32px] leading-[1.15] font-extrabold" data-testid="mistakes-summary">
              Đã gỡ {phase.removed} câu khỏi danh sách
            </h1>
            <p className="text-base">
              Lượt này đúng {phase.correct}/{phase.total} câu.{" "}
              {phase.remaining > 0 ? `Còn ${phase.remaining} câu cần ôn.` : "Danh sách đã sạch."}
            </p>
            <p className="text-base text-ink-2">Câu cần trả lời đúng 2 lần liên tiếp mới được gỡ.</p>
          </Card>
          <div className="mt-6 flex flex-col gap-3">
            {phase.remaining > 0 ? (
              <Button variant="lift" size="lg" onClick={start}>
                Ôn tiếp
              </Button>
            ) : null}
            <Button href="/trac-nghiem" variant={phase.remaining > 0 ? "secondary" : "lift"} size="lg">
              Về Kiểm tra
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main id="noi-dung" tabIndex={-1} className={shell}>
      <h1 className="sr-only">Ôn lại câu sai</h1>
      <ChoiceRunner items={phase.items} view={view} onAnswer={onAnswer} onDone={onDone} exitHref="/trac-nghiem" label="Tiến độ ôn lại câu sai" />
    </main>
  );
}
