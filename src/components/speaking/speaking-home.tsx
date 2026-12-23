"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/ui/EmptyState";
import { LessonCard } from "@/ui/LessonCard";
import { LessonList, type LessonLevel } from "@/ui/LessonList";
import { Ruby } from "@/ui/Ruby";
import { skillById, toneClass } from "@/ui/skills";
import { listReading, type ReadingListItem } from "@/lib/learning/reading";
import { fetchProfile } from "@/lib/profile/settings";
import { useCurrentUserId } from "@/components/auth/current-user";
import { readPracticed } from "./practiced";

/** Trang chung `/noi`: bài "Nói theo" (shadowing trên bài nghe) và lối vào Kaiwa. */
export function SpeakingHome() {
  const userId = useCurrentUserId();
  const [items, setItems] = useState<ReadingListItem[] | null>(null);
  const [profileLevel, setProfileLevel] = useState<LessonLevel | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<LessonLevel | null>(null);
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

  const level: LessonLevel = picked ?? profileLevel ?? "N5";
  const all = items ?? [];
  const list = all.filter((p) => p.level === level);
  const levelCounts = items
    ? { N5: all.filter((p) => p.level === "N5").length, N4: all.filter((p) => p.level === "N4").length }
    : null;
  const done = list.filter((p) => (counts.get(p.id) ?? 0) > 0).length;
  const kaiwa = skillById("kaiwa");

  return (
    <LessonList
      skill="noi"
      title="Luyện nói"
      hint="Nghe mẫu từng câu, ghi âm nói lại, tự nghe so sánh."
      level={level}
      onLevel={setPicked}
      counts={levelCounts}
      progress={{ done, total: list.length }}
      status={failed ? "error" : items === null ? "loading" : "ready"}
      failText="Chưa tải được danh sách bài."
      onRetry={load}
      panelLabel={`Nói theo ${level}`}
      empty={
        level === "N4" ? (
          <EmptyState scene="noi" title="Bài N4 sắp có" body="Bạn có thể luyện các bài N5 trước." />
        ) : (
          <EmptyState scene="noi" title="Bài đang được soạn" body="Khi có bài đã duyệt, danh sách sẽ hiện ở đây." />
        )
      }
      below={
        <section aria-labelledby="kaiwa-h" className="mt-8">
          <Link
            href="/kaiwa"
            className={`press relative isolate flex min-h-[112px] flex-col justify-center gap-1 overflow-hidden rounded-[28px] p-6 ${toneClass[kaiwa.tone]}`}
          >
            <span
              aria-hidden="true"
              data-glyph={kaiwa.glyph}
              className="font-kanji pointer-events-none absolute -right-2 -bottom-6 -z-10 text-[120px] leading-none opacity-[0.22] select-none after:content-[attr(data-glyph)]"
            />
            <h2 id="kaiwa-h" className="text-[24px] leading-[1.2] font-extrabold">
              Kaiwa
              <span aria-hidden="true"> →</span>
            </h2>
            <p className="text-base">Đóng một vai trong tình huống thật, chọn câu trả lời và nói lại.</p>
          </Link>
        </section>
      }
    >
      {list.map((p, i) => {
        const n = counts.get(p.id) ?? 0;
        return (
          <LessonCard
            key={p.id}
            href={`/noi/${encodeURIComponent(p.id)}`}
            skill="noi"
            index={i + 1}
            title={<Ruby text={p.titleRuby || p.titleJa} />}
            subtitle={p.title}
            meta={
              <>
                <span>{p.topic}</span>
                <span>{p.speakers.length} người nói</span>
              </>
            }
            done={n > 0 ? `Đã luyện ${n} câu` : null}
          />
        );
      })}
    </LessonList>
  );
}
