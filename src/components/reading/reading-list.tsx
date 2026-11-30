"use client";

import { useEffect, useState } from "react";
import { EmptyState } from "@/ui/EmptyState";
import { LessonCard } from "@/ui/LessonCard";
import { LessonList } from "@/ui/LessonList";
import { Ruby } from "@/ui/Ruby";
import { listReading, myReadingResults, type ReadingKind, type ReadingListItem, type ReadingResult } from "@/lib/learning/reading";
import { fetchProfile } from "@/lib/profile/settings";

type Level = "N5" | "N4";

interface ListData {
  items: ReadingListItem[];
  results: Map<string, ReadingResult>;
  profileLevel: Level | null;
}

const TEXT = {
  reading: {
    base: "/doc",
    title: "Đọc hiểu",
    skill: "doc",
    meta: "Bài đọc ngắn có furigana, 3 câu hỏi sau bài.",
    fail: "Chưa tải được danh sách bài đọc.",
    soonTitle: "Bài đọc N4 sắp có",
    soonBody: "Bạn có thể đọc các bài N5 trước.",
    emptyTitle: "Bài đọc đang được soạn",
  },
  listening: {
    base: "/nghe",
    title: "Nghe hội thoại",
    skill: "nghe",
    meta: "Nghe hội thoại ngắn, rồi trả lời 3 câu hỏi.",
    fail: "Chưa tải được danh sách bài nghe.",
    soonTitle: "Bài nghe N4 sắp có",
    soonBody: "Bạn có thể nghe các bài N5 trước.",
    emptyTitle: "Bài nghe đang được soạn",
  },
} as const;

/** Danh sách bài đọc (`/doc`) hoặc bài nghe (`/nghe`) theo `kind`. */
export function ReadingList({ kind = "reading" }: { kind?: ReadingKind }) {
  const t = TEXT[kind];
  const [data, setData] = useState<ListData | null>(null);
  const [failed, setFailed] = useState(false);
  // null: người dùng chưa chọn tab, dùng cấp độ hồ sơ (mặc định N5).
  const [picked, setPicked] = useState<Level | null>(null);

  function load() {
    setFailed(false);
    setData(null);
    Promise.all([
      listReading(undefined, kind),
      // Lỗi đọc hồ sơ chỉ làm mất tab mặc định theo cấp độ.
      fetchProfile()
        .then((r) => (r.ok && (r.data.profile.level === "N5" || r.data.profile.level === "N4") ? r.data.profile.level : null))
        .catch(() => null),
      // Lỗi đọc kết quả chỉ làm mất nhãn "Đã làm", không chặn danh sách.
      myReadingResults().catch(() => new Map<string, ReadingResult>()),
    ])
      .then(([items, profileLevel, results]) => setData({ items, results, profileLevel }))
      .catch(() => setFailed(true));
  }
  useEffect(() => {
    // Tải nội dung khi vào trang.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const level: Level = picked ?? data?.profileLevel ?? "N5";
  const all = data?.items ?? [];
  const list = all.filter((p) => p.level === level);
  const counts = data ? { N5: all.filter((p) => p.level === "N5").length, N4: all.filter((p) => p.level === "N4").length } : null;
  const done = data ? list.filter((p) => data.results.has(p.id)).length : 0;

  return (
    <LessonList
      skill={t.skill}
      title={t.title}
      hint={t.meta}
      level={level}
      onLevel={setPicked}
      counts={counts}
      progress={{ done, total: list.length }}
      status={failed ? "error" : data === null ? "loading" : "ready"}
      failText={t.fail}
      onRetry={load}
      panelLabel={`${t.title} ${level}`}
      empty={
        level === "N4" ? (
          <EmptyState scene={t.skill} title={t.soonTitle} body={t.soonBody} />
        ) : (
          <EmptyState scene={t.skill} title={t.emptyTitle} body="Khi có bài đã duyệt, danh sách sẽ hiện ở đây." />
        )
      }
    >
      {list.map((p, i) => {
        const res = data?.results.get(p.id);
        return (
          <LessonCard
            key={p.id}
            href={`${t.base}/${encodeURIComponent(p.id)}`}
            skill={t.skill}
            index={i + 1}
            title={<Ruby text={p.titleRuby || p.titleJa} />}
            subtitle={p.title}
            meta={
              <>
                <span>{p.topic}</span>
                {kind === "listening" && p.speakers.length > 0 ? <span>{p.speakers.length} người nói</span> : null}
                <span>3 câu hỏi</span>
              </>
            }
            done={res ? `Đã làm ${res.best}/${res.total}` : null}
          />
        );
      })}
    </LessonList>
  );
}
