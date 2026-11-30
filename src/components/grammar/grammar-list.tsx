"use client";

import { useEffect, useState } from "react";
import { EmptyState } from "@/ui/EmptyState";
import { LessonCard } from "@/ui/LessonCard";
import { LessonList, type LessonLevel } from "@/ui/LessonList";
import { learnedGrammarIds, listGrammar, type GrammarListItem } from "@/lib/learning/grammar";
import { fetchProfile } from "@/lib/profile/settings";
import { displayPattern } from "./pattern-display";

interface GrammarData {
  points: GrammarListItem[];
  learned: Set<string>;
  profileLevel: LessonLevel | null;
}

export function GrammarList() {
  const [data, setData] = useState<GrammarData | null>(null);
  const [failed, setFailed] = useState(false);
  // null: người dùng chưa chọn tab, dùng cấp độ hồ sơ (mặc định N5).
  const [picked, setPicked] = useState<LessonLevel | null>(null);

  function load() {
    setFailed(false);
    setData(null);
    Promise.all([
      listGrammar(),
      // Lỗi đọc hồ sơ chỉ làm mất tab mặc định theo cấp độ.
      fetchProfile()
        .then((r) => (r.ok && (r.data.profile.level === "N5" || r.data.profile.level === "N4") ? r.data.profile.level : null))
        .catch(() => null),
      // Lỗi đọc trạng thái chỉ làm mất nhãn "Đã học", không chặn danh sách.
      learnedGrammarIds().catch(() => new Set<string>()),
    ])
      .then(([points, profileLevel, learned]) => setData({ points, learned, profileLevel }))
      .catch(() => setFailed(true));
  }
  useEffect(() => {
    // Tải nội dung khi vào trang.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  const level: LessonLevel = picked ?? data?.profileLevel ?? "N5";
  const all = data?.points ?? [];
  const list = all.filter((p) => p.level === level);
  const counts = data ? { N5: all.filter((p) => p.level === "N5").length, N4: all.filter((p) => p.level === "N4").length } : null;
  const done = data ? list.filter((p) => data.learned.has(p.cardId)).length : 0;

  return (
    <LessonList
      skill="ngu-phap"
      title="Ngữ pháp"
      hint="Mẫu câu, ví dụ có furigana, bài luyện ngắn."
      level={level}
      onLevel={setPicked}
      counts={counts}
      progress={{ done, total: list.length }}
      status={failed ? "error" : data === null ? "loading" : "ready"}
      failText="Chưa tải được danh sách ngữ pháp."
      onRetry={load}
      panelLabel={`Ngữ pháp ${level}`}
      empty={
        level === "N4" ? (
          <EmptyState scene="ngu-phap" title="Ngữ pháp N4 sắp có" body="Bạn có thể học ngữ pháp N5 trước." />
        ) : (
          <EmptyState scene="ngu-phap" title="Bài ngữ pháp đang được soạn" body="Khi có bài đã duyệt, danh sách sẽ hiện ở đây." />
        )
      }
    >
      {list.map((p, i) => (
        <LessonCard
          key={p.cardId}
          href={`/ngu-phap/${encodeURIComponent(p.pointId)}`}
          skill="ngu-phap"
          index={i + 1}
          title={
            <span lang="ja" className="font-jp">
              {p.title}
            </span>
          }
          note={displayPattern(p.pattern)}
          subtitle={displayPattern(p.meaning_vi)}
          done={data?.learned.has(p.cardId) ? "Đã học" : null}
        />
      ))}
    </LessonList>
  );
}
