"use client";

import { useEffect, useState } from "react";
import { useCurrentUserId } from "@/components/auth/current-user";
import { EmptyState } from "@/ui/EmptyState";
import { LessonCard } from "@/ui/LessonCard";
import { LessonList, type LessonLevel } from "@/ui/LessonList";
import { Ruby } from "@/ui/Ruby";
import { listKaiwa, readKaiwaDone, type KaiwaDone, type KaiwaListItem } from "@/lib/learning/kaiwa";
import { fetchProfile } from "@/lib/profile/settings";

interface ListData {
  items: KaiwaListItem[];
  done: KaiwaDone;
  profileLevel: LessonLevel | null;
}

/** Danh sách kịch bản kaiwa theo tab cấp độ (mặc định theo hồ sơ). */
export function KaiwaList() {
  const userId = useCurrentUserId();
  const [data, setData] = useState<ListData | null>(null);
  const [failed, setFailed] = useState(false);
  // null: người dùng chưa chọn tab, dùng cấp độ hồ sơ (mặc định N5).
  const [picked, setPicked] = useState<LessonLevel | null>(null);

  function load() {
    setFailed(false);
    setData(null);
    Promise.all([
      listKaiwa(),
      // Lỗi đọc hồ sơ chỉ làm mất tab mặc định theo cấp độ.
      fetchProfile()
        .then((r) => (r.ok && (r.data.profile.level === "N5" || r.data.profile.level === "N4") ? r.data.profile.level : null))
        .catch(() => null),
      // Tiến độ nằm ở máy; không đọc được thì chỉ mất nhãn "Đã hoàn thành".
      Promise.resolve(userId ? readKaiwaDone(userId) : ({} as KaiwaDone)),
    ])
      .then(([items, profileLevel, done]) => setData({ items, done, profileLevel }))
      .catch(() => setFailed(true));
  }
  useEffect(() => {
    // Tải nội dung khi vào trang.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const level: LessonLevel = picked ?? data?.profileLevel ?? "N5";
  const all = data?.items ?? [];
  const list = all.filter((p) => p.level === level);
  const counts = data
    ? { N5: all.filter((p) => p.level === "N5").length, N4: all.filter((p) => p.level === "N4").length }
    : null;
  const done = data ? list.filter((p) => data.done[p.id]).length : 0;

  return (
    <LessonList
      skill="kaiwa"
      title="Kaiwa"
      hint="Nhập vai: nghe, chọn câu trả lời tự nhiên, nói lại."
      level={level}
      onLevel={setPicked}
      counts={counts}
      progress={{ done, total: list.length }}
      status={failed ? "error" : data === null ? "loading" : "ready"}
      failText="Chưa tải được danh sách kịch bản kaiwa."
      onRetry={load}
      panelLabel={`Kaiwa ${level}`}
      empty={
        level === "N4" ? (
          <EmptyState scene="kaiwa" title="Kaiwa N4 sắp có" body="Bạn có thể luyện các tình huống N5 trước." />
        ) : (
          <EmptyState scene="kaiwa" title="Kịch bản kaiwa đang được soạn" body="Khi có kịch bản đã duyệt, danh sách sẽ hiện ở đây." />
        )
      }
    >
      {list.map((p, i) => {
        const res = data?.done[p.id];
        return (
          <LessonCard
            key={p.id}
            href={`/kaiwa/${encodeURIComponent(p.id)}`}
            skill="kaiwa"
            index={i + 1}
            title={<Ruby text={p.titleRuby || p.titleJa} />}
            subtitle={p.title}
            meta={<span>{p.roleVi}</span>}
            done={res ? `Đã hoàn thành ${res.score}/${res.total}` : null}
          />
        );
      })}
    </LessonList>
  );
}
