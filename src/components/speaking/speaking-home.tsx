"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { EmptyState } from "@/ui/EmptyState";
import { Notice } from "@/ui/Notice";
import { PageHeader } from "@/ui/PageHeader";
import { Ruby } from "@/ui/Ruby";
import { SectionTitle } from "@/ui/SectionTitle";
import { Seal } from "@/ui/Seal";
import { Reveal } from "@/ui/motion/Reveal";
import { listReading, type ReadingListItem } from "@/lib/learning/reading";
import { fetchProfile } from "@/lib/profile/settings";
import { useRecordingUserId } from "@/lib/recording/hooks";
import { readPracticed } from "./practiced";

type Level = "N5" | "N4";
const LEVELS: Level[] = ["N5", "N4"];

/** Trang chung `/noi`: khối "Nói theo" (shadowing trên bài nghe) và khối "Kaiwa". */
export function SpeakingHome() {
  const userId = useRecordingUserId();
  const [items, setItems] = useState<ReadingListItem[] | null>(null);
  const [profileLevel, setProfileLevel] = useState<Level | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<Level | null>(null);
  const [counts, setCounts] = useState<Map<string, number>>(new Map());

  function load() {
    setFailed(false);
    setItems(null);
    Promise.all([
      listReading(undefined, "listening"),
      fetchProfile()
        .then((r) => (r.ok && (r.data.profile.level === "N5" || r.data.profile.level === "N4") ? r.data.profile.level : null))
        .catch(() => null),
    ])
      .then(([list, lv]) => {
        setItems(list);
        setProfileLevel(lv);
      })
      .catch(() => setFailed(true));
  }
  useEffect(() => {
    // Tải nội dung khi vào trang.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  // Số câu đã luyện (localStorage, theo người dùng).
  useEffect(() => {
    if (!userId || !items) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCounts(new Map(items.map((p) => [p.id, readPracticed(userId, p.id).length])));
  }, [userId, items]);

  const level: Level = picked ?? profileLevel ?? "N5";
  const list = (items ?? []).filter((p) => p.level === level);
  const hasN4 = (items ?? []).some((p) => p.level === "N4");

  return (
    <main id="noi-dung" tabIndex={-1} className="flex flex-col px-4 pt-4 pb-8 lg:px-10 lg:pt-10">
      <PageHeader
        title="Luyện nói"
        mark="nói"
        meta="Nói theo mẫu từng câu, tự nghe lại giọng mình. Không chấm điểm, bản ghi chỉ nằm trên máy này."
      />

      <section aria-labelledby="noi-theo-h" className="mt-8 flex flex-col gap-4">
        <SectionTitle id="noi-theo-h">Nói theo</SectionTitle>
        <p className="text-base text-ink-2">Chọn một bài hội thoại, nghe mẫu từng câu rồi ghi âm nói lại.</p>

        <div role="tablist" aria-label="Cấp độ" className="flex gap-2 lg:max-w-[420px]">
          {LEVELS.map((l) => {
            const active = l === level;
            return (
              <button
                key={l}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setPicked(l)}
                className={`press min-h-11 flex-1 rounded-full border-2 border-ink px-4 text-base font-bold ${
                  active ? "bg-ink text-paper" : "bg-paper text-ink hover:bg-sand"
                }`}
              >
                {l}
                {l === "N4" && items !== null && !hasN4 ? <span className="ml-1.5 text-[14px] font-medium">Sắp có</span> : null}
              </button>
            );
          })}
        </div>

        <div role="tabpanel" aria-label={`Nói theo ${level}`}>
          {failed ? (
            <div>
              <Notice tone="error">Chưa tải được danh sách bài.</Notice>
              <Button className="mt-3" onClick={load}>
                Thử lại
              </Button>
            </div>
          ) : items === null ? (
            <p role="status" className="text-center text-base text-ink-2">
              Đang tải…
            </p>
          ) : list.length === 0 ? (
            level === "N4" ? (
              <EmptyState title="Bài N4 sắp có" body="Bạn có thể luyện các bài N5 trước." />
            ) : (
              <EmptyState title="Bài đang được soạn" body="Khi có bài đã duyệt, danh sách sẽ hiện ở đây." />
            )
          ) : (
            <ol className="m-0 grid list-none grid-cols-1 gap-3 p-0 lg:grid-cols-2">
              {list.map((p, i) => {
                const n = counts.get(p.id) ?? 0;
                return (
                  <Reveal as="li" key={p.id} index={Math.min(i, 6)}>
                    <Link
                      href={`/noi/${encodeURIComponent(p.id)}`}
                      className="press flex min-h-[96px] items-start gap-4 rounded-[22px] bg-sand p-4 hover:bg-hair lg:bg-paper lg:hover:bg-sand"
                    >
                      <Seal char={String(p.sort)} size={36} rotate={i % 2 ? 4 : -4} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[22px] leading-[2] font-bold [overflow-wrap:anywhere]">
                          <Ruby text={p.titleRuby || p.titleJa} />
                        </span>
                        <span className="mt-1 block text-base font-medium">{p.title}</span>
                        <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-ink-2">
                          <span>{p.topic}</span>
                          <span aria-hidden="true">·</span>
                          <span>{p.speakers.length} người nói</span>
                          {n > 0 ? (
                            <span className="rounded-lg bg-marker px-2 py-0.5 font-bold text-ink">Đã luyện {n} câu</span>
                          ) : null}
                        </span>
                      </span>
                    </Link>
                  </Reveal>
                );
              })}
            </ol>
          )}
        </div>
      </section>

      <section aria-labelledby="kaiwa-h" className="mt-10 flex flex-col gap-4">
        <SectionTitle id="kaiwa-h">Kaiwa</SectionTitle>
        <Card tone="sand" className="flex flex-col items-start gap-3 lg:p-6">
          <p className="text-base">Đóng một vai trong tình huống thật, chọn câu trả lời tự nhiên và nói lại câu đó.</p>
          <Button href="/kaiwa" variant="primary">
            Vào Kaiwa
            <span aria-hidden="true">→</span>
          </Button>
        </Card>
      </section>
    </main>
  );
}
