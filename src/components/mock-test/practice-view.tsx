"use client";

import { useState } from "react";
import { ChoiceRunner, type ChoiceView } from "@/components/mistakes/choice-runner";
import { useMistakeCount } from "@/components/mistakes/use-mistake-count";
import { useCurrentUserId } from "@/components/auth/current-user";
import { FURIGANA_KEY, readFlag, writeFlag } from "@/components/reading/flags";
import { mistakeFromMock, recordMistakes } from "@/lib/mistakes";
import { LISTEN_MAX_PLAYS, allQuestions, practiceLabel, type MockQuestion, type MockTest } from "@/lib/mock-test";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Notice } from "@/ui/Notice";
import { Ruby } from "@/ui/Ruby";
import { ToggleChip } from "@/ui/ToggleChip";
import { ListeningPlayer } from "./listening-player";
import { Stem } from "./question-card";
import "./mock-test.css";

/**
 * Bài luyện phần yếu sau thi thử: các câu của một phần, báo đúng/sai ngay, không đồng hồ.
 * Không ghi lịch sử thi thử, không XP; câu sai vào danh sách ôn lại như các nơi khác.
 */
export function PracticeView({ test, onAgain, onBack }: { test: MockTest; onAgain: () => Promise<boolean>; onBack: () => void }) {
  const section = test.sections[0];
  const questions = allQuestions(test);
  const userId = useCurrentUserId();
  const mistakeCount = useMistakeCount(userId);
  const [showRuby, setShowRuby] = useState(() => readFlag(FURIGANA_KEY, true));
  const [plays, setPlays] = useState<Record<string, number>>({});
  const [result, setResult] = useState<{ correct: number; total: number } | null>(null);
  const [againBusy, setAgainBusy] = useState(false);
  const [againFailed, setAgainFailed] = useState(false);

  const view = (q: MockQuestion, answered: boolean): ChoiceView => {
    const passage = q.groupId ? section.passages.find((p) => p.id === q.groupId) : undefined;
    const pIndex = passage ? section.passages.indexOf(passage) + 1 : 0;
    return {
      instruction: q.instruction,
      stem: (
        <div className="text-left">
          <Stem q={q} showRuby={showRuby} reveal={answered} />
        </div>
      ),
      options: q.options,
      optionsLang: q.optionsLang,
      correct: q.correct,
      explain: q.explain,
      translation: q.translation,
      above:
        passage && section.id === "reading" ? (
          <Card tone="sand" data-testid="practice-passage">
            <div className="flex flex-col gap-3">
              {passage.paragraphs.map((para, pi) => (
                <p key={pi} className="text-[22px] leading-[2.1] [overflow-wrap:anywhere]">
                  {para.map((s, si) => (
                    <Ruby key={si} text={s.ruby || s.ja} hide={!showRuby} />
                  ))}
                </p>
              ))}
            </div>
          </Card>
        ) : passage && section.id === "listening" ? (
          <ListeningPlayer
            passage={passage}
            index={pIndex}
            used={Math.min(plays[passage.id] ?? 0, LISTEN_MAX_PLAYS)}
            onPlay={() => setPlays((p) => ({ ...p, [passage.id]: (p[passage.id] ?? 0) + 1 }))}
          />
        ) : undefined,
    };
  };

  if (result) {
    return (
      <main id="noi-dung" tabIndex={-1} className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col justify-center gap-6 px-4 py-10">
        <Card tone="slab" className="flex flex-col gap-2 [--slab-shadow:var(--seal)]">
          <p className="text-[14px] font-bold tracking-wide text-ink-2">LUYỆN PHẦN YẾU · {section.title.toUpperCase()}</p>
          <h1 className="text-[32px] leading-[1.15] font-extrabold" data-testid="practice-total">
            Đúng {result.correct}/{result.total} câu
          </h1>
          <p className="text-base text-ink-2">Bài luyện không tính vào lịch sử thi thử.</p>
        </Card>
        <div className="flex flex-col gap-3">
          {againFailed ? <Notice tone="error">Chưa dựng được bài luyện, cần kết nối mạng. Thử lại sau nhé.</Notice> : null}
          <Button
            variant="lift"
            size="lg"
            data-testid="practice-again"
            loading={againBusy}
            onClick={() => {
              setAgainBusy(true);
              setAgainFailed(false);
              void onAgain().then((ok) => {
                if (!ok) {
                  setAgainFailed(true);
                  setAgainBusy(false);
                }
              });
            }}
          >
            Luyện bộ khác
          </Button>
          {mistakeCount > 0 ? (
            <Button href="/on-loi-sai" variant="secondary" size="lg" data-testid="mistakes-review-link">
              Ôn lại câu sai
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onBack}>
            Về màn bắt đầu
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main id="noi-dung" tabIndex={-1} className="mx-auto flex min-h-dvh w-full max-w-[640px] flex-col px-4 pt-3 pb-8 lg:pt-6">
      <h1 className="sr-only">
        {practiceLabel(section.id)}: {section.title}
      </h1>
      <div className="mb-3 flex items-center">
        <ToggleChip
          label="Furigana"
          pressed={showRuby}
          onToggle={() => {
            writeFlag(FURIGANA_KEY, !showRuby);
            setShowRuby(!showRuby);
          }}
        />
      </div>
      <ChoiceRunner
        items={questions}
        view={view}
        onAnswer={(q, ok) => {
          if (!ok) {
            const passage = q.groupId ? section.passages.find((p) => p.id === q.groupId) : undefined;
            recordMistakes(userId, [mistakeFromMock(q, passage)]);
          }
        }}
        onDone={(r) => setResult({ correct: r.filter(Boolean).length, total: r.length })}
        exitHref="/trac-nghiem"
        label="Tiến độ bài luyện"
      />
    </main>
  );
}
