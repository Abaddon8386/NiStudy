"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/ui/Button";
import { EmptyState } from "@/ui/EmptyState";
import { Notice } from "@/ui/Notice";
import { PageHeader } from "@/ui/PageHeader";
import { Ruby } from "@/ui/Ruby";
import { Seal } from "@/ui/Seal";
import { Reveal } from "@/ui/motion/Reveal";
import { currentKaiwaUser, listKaiwa, readKaiwaDone, type KaiwaDone, type KaiwaListItem } from "@/lib/learning/kaiwa";
import { fetchProfile } from "@/lib/profile/settings";

type Level = "N5" | "N4";
const LEVELS: Level[] = ["N5", "N4"];

interface ListData {
  items: KaiwaListItem[];
  done: KaiwaDone;
  profileLevel: Level | null;
}

/** Danh sách kịch bản kaiwa theo tab cấp độ (mặc định theo hồ sơ). */
export function KaiwaList() {
  const [data, setData] = useState<ListData | null>(null);
  const [failed, setFailed] = useState(false);
  // null: người dùng chưa chọn tab, dùng cấp độ hồ sơ (mặc định N5).
  const [picked, setPicked] = useState<Level | null>(null);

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
      currentKaiwaUser().then((uid) => (uid ? readKaiwaDone(uid) : ({} as KaiwaDone))),
    ])
      .then(([items, profileLevel, done]) => setData({ items, done, profileLevel }))
      .catch(() => setFailed(true));
  }
  useEffect(() => {
    // Tải nội dung khi vào trang.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  const level: Level = picked ?? data?.profileLevel ?? "N5";
  const list = (data?.items ?? []).filter((p) => p.level === level);
  const hasN4 = (data?.items ?? []).some((p) => p.level === "N4");

  return (
    <main id="noi-dung" tabIndex={-1} className="flex flex-col px-4 pt-4 pb-8 lg:px-10 lg:pt-10">
      <PageHeader
        title="Kaiwa"
        mark="Kaiwa"
        meta="Đóng một vai trong tình huống thật: nghe người kia nói, chọn câu trả lời tự nhiên rồi nói lại. Không tính điểm, không gửi gì lên máy chủ."
      />

      <div role="tablist" aria-label="Cấp độ" className="mt-5 flex gap-2 lg:max-w-[420px]">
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
              {l === "N4" && data !== null && !hasN4 ? <span className="ml-1.5 text-[14px] font-medium">Sắp có</span> : null}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" aria-label={`Kaiwa ${level}`} className="mt-6">
        {failed ? (
          <div>
            <Notice tone="error">Chưa tải được danh sách kịch bản kaiwa.</Notice>
            <Button className="mt-3" onClick={load}>
              Thử lại
            </Button>
          </div>
        ) : data === null ? (
          <p role="status" className="text-center text-base text-ink-2">
            Đang tải…
          </p>
        ) : list.length === 0 ? (
          level === "N4" ? (
            <EmptyState title="Kaiwa N4 sắp có" body="Bạn có thể luyện các tình huống N5 trước." />
          ) : (
            <EmptyState title="Kịch bản kaiwa đang được soạn" body="Khi có kịch bản đã duyệt, danh sách sẽ hiện ở đây." />
          )
        ) : (
          <ol className="m-0 grid list-none grid-cols-1 gap-3 p-0 lg:grid-cols-2">
            {list.map((p, i) => {
              const res = data.done[p.id];
              return (
                <Reveal as="li" key={p.id} index={Math.min(i, 6)}>
                  <Link
                    href={`/kaiwa/${encodeURIComponent(p.id)}`}
                    className="press flex min-h-[96px] items-start gap-4 rounded-[22px] bg-sand p-4 hover:bg-hair lg:bg-paper lg:hover:bg-sand"
                  >
                    <Seal char={String(p.sort)} size={36} rotate={i % 2 ? 4 : -4} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[22px] leading-[2] font-bold [overflow-wrap:anywhere]">
                        <Ruby text={p.titleRuby || p.titleJa} />
                      </span>
                      <span className="mt-1 block text-base font-medium">{p.title}</span>
                      <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-ink-2">
                        <span>{p.roleVi}</span>
                        {res ? (
                          <span className="rounded-lg bg-marker px-2 py-0.5 font-bold text-ink">
                            Đã hoàn thành {res.score}/{res.total}
                          </span>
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
    </main>
  );
}
