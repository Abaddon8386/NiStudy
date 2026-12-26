"use client";

import { useEffect, useState } from "react";
import { useCurrentUserId } from "@/components/auth/current-user";
import type { SavedKind } from "@/lib/saved";
import { loadSavedExamples, type SavedExample } from "@/lib/saved/examples";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { ChipGroup } from "@/ui/ChipGroup";
import { EmptyState } from "@/ui/EmptyState";
import { ExampleSentence } from "@/ui/ExampleSentence";
import { ExitLink } from "@/ui/ExitLink";
import { LessonHero } from "@/ui/LessonHero";
import { SpeakButton } from "@/ui/SpeakButton";
import { useSaved } from "./use-saved";

type Filter = "all" | SavedKind;
const FILTERS = [
  { value: "all", label: "Tất cả" },
  { value: "vocab", label: "Từ vựng" },
  { value: "kanji", label: "Kanji" },
] as const;

const shell = "mx-auto w-full max-w-[760px] px-4 pt-4 pb-10 lg:px-8 lg:pt-10";

/** Danh sách từ và kanji đã lưu (mới nhất trước). Chỉ đọc localStorage nên dùng được khi mất mạng. */
export function SavedList() {
  const userId = useCurrentUserId();
  const { items, remove } = useSaved(userId);
  const [filter, setFilter] = useState<Filter>("all");
  const [examples, setExamples] = useState<Map<string, SavedExample>>(new Map());
  const [tried, setTried] = useState<Set<string>>(new Set());
  const vocabIds = items
    .filter((i) => i.kind === "vocab" && !tried.has(i.id))
    .map((i) => i.id)
    .join("\n");
  useEffect(() => {
    if (!vocabIds) return;
    const ids = vocabIds.split("\n");
    let live = true;
    loadSavedExamples(ids).then((m) => {
      if (!live) return;
      if (m === null) return;
      setTried((t) => new Set([...t, ...ids]));
      if (m.size > 0) setExamples((prev) => new Map([...prev, ...m]));
    });
    return () => {
      live = false;
    };
  }, [vocabIds]);
  const shown = filter === "all" ? items : items.filter((i) => i.kind === filter);

  return (
    <main id="noi-dung" tabIndex={-1} className={shell}>
      <header>
        <ExitLink href="/hoc" />
      </header>
      <div className="mt-2 flex flex-col gap-5">
        <LessonHero skill="da-luu" size="list" title="Từ đã lưu" subtitle="Những từ và kanji bạn đánh dấu khi ôn thẻ." />
        {items.length === 0 ? (
          <div data-testid="saved-empty">
            <EmptyState
              scene="da-luu"
              title="Chưa lưu từ nào"
              body="Khi ôn thẻ từ vựng hoặc kanji, lật thẻ rồi bấm ★ Lưu từ để giữ lại ở đây. Danh sách chỉ nằm trên thiết bị này."
              action={
                <Button href="/on-tap" variant="lift" size="lg">
                  Đi ôn thẻ
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <Card tone="slab">
              <ChipGroup legend="Loại" name="saved-filter" value={filter} options={[...FILTERS]} onChange={setFilter} />
            </Card>
            <p role="status" className="text-base text-ink-2" data-testid="saved-count">
              {shown.length} mục
            </p>
            {shown.length === 0 ? <p className="text-base text-ink-2">Chưa có mục nào trong nhóm này.</p> : null}
            <ul className="flex list-none flex-col gap-4 p-0">
              {shown.map((s) => (
                <li key={s.id}>
                  <Card tone="slab" className="flex flex-col gap-3" data-saved-id={s.id}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p lang="ja" className="font-kanji text-[36px] leading-[1.25] font-bold [overflow-wrap:anywhere]">
                          {s.text}
                        </p>
                        {s.reading ? (
                          <p lang="ja" className="font-jp text-[20px] leading-snug text-ink-2 [overflow-wrap:anywhere]">
                            {s.reading}
                          </p>
                        ) : null}
                      </div>
                      {s.kind === "vocab" ? <SpeakButton text={s.reading || s.text} label={s.text} /> : null}
                    </div>
                    {s.hanViet ? <p className="text-base font-extrabold">{s.hanViet.toLocaleUpperCase("vi")}</p> : null}
                    <p className="text-[18px] leading-snug">{s.meaning || "Đang bổ sung"}</p>
                    {s.kind === "vocab" && examples.get(s.id) ? (
                      <ExampleSentence
                        testId="saved-example"
                        ja={examples.get(s.id)!.ja}
                        vi={examples.get(s.id)!.vi}
                        className="border-t-2 border-ink/15 pt-3"
                      />
                    ) : null}
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-base text-ink-2">
                        {s.kind === "vocab" ? "Từ vựng" : "Kanji"}
                        {s.level ? ` · ${s.level}` : ""}
                      </p>
                      <Button variant="secondary" onClick={() => remove(s.id)} aria-label={`Bỏ lưu ${s.text}`}>
                        Bỏ lưu
                      </Button>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </main>
  );
}
