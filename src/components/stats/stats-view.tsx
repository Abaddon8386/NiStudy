"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useCurrentUserId } from "@/components/auth/current-user";
import { studyDate } from "@/lib/domain/study-day";
import { deviceTimeZone } from "@/lib/learning/api";
import { loadStats, type StatsData } from "@/lib/learning/stats";
import { Button } from "@/ui/Button";
import { ExitLink } from "@/ui/ExitLink";
import { LessonHero } from "@/ui/LessonHero";
import { HeatSection, LapsedSection, ReadinessSection, ScoresSection } from "./stats-sections";
import "./stats.css";

type Phase = { kind: "loading" } | { kind: "offline" } | { kind: "ready"; data: StatsData; today: string };

const shell = "mx-auto w-full max-w-[760px] px-4 pt-4 pb-10 lg:px-8 lg:pt-10";

/** Trang Thống kê: sẵn sàng N5/N4, lịch ôn 12 tuần, thẻ hay quên, điểm kiểm tra. Cần mạng (đọc từ máy chủ). */
export function StatsView() {
  const userId = useCurrentUserId();
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });

  const load = useCallback(async () => {
    if (!userId) return;
    setPhase({ kind: "loading" });
    if (!navigator.onLine) return setPhase({ kind: "offline" });
    const today = studyDate(new Date(), deviceTimeZone());
    const r = await loadStats(userId, today);
    setPhase(r.ok ? { kind: "ready", data: r.data, today } : { kind: "offline" });
  }, [userId]);

  useEffect(() => {
    // Tải dữ liệu khi vào trang.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    if (phase.kind !== "offline") return;
    const retry = () => void load();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [phase.kind, load]);

  if (phase.kind === "loading") {
    return (
      <main id="noi-dung" tabIndex={-1} className={shell} aria-busy="true">
        <h1 className="sr-only">Thống kê</h1>
        <p role="status" className="py-24 text-center text-base text-ink-2">
          Đang tính thống kê…
        </p>
      </main>
    );
  }

  if (phase.kind === "offline") {
    return (
      <main id="noi-dung" tabIndex={-1} className={shell}>
        <h1 className="sr-only">Thống kê</h1>
        <div className="px-4 py-20 text-center">
          <p role="alert" className="text-[24px] leading-snug font-bold">
            Thống kê cần kết nối mạng.
          </p>
          <p className="mt-2 text-base text-ink-2">Có mạng lại, trang sẽ tự mở. Bạn cũng có thể thử lại ngay.</p>
          <Button variant="lift" size="lg" className="mt-6" onClick={() => void load()}>
            Thử lại
          </Button>
          <p className="mt-4">
            <Link href="/trac-nghiem" className="inline-flex min-h-11 items-center text-base underline underline-offset-4">
              Về trang Kiểm tra
            </Link>
          </p>
        </div>
      </main>
    );
  }

  const { data } = phase;
  return (
    <main id="noi-dung" tabIndex={-1} className={shell}>
      <header>
        <ExitLink href="/trac-nghiem" />
      </header>
      <div className="mt-2 flex flex-col gap-5">
        <LessonHero skill="thong-ke" size="list" title="Thống kê" subtitle="Bạn đã học được bao nhiêu và đang nhớ chắc đến đâu." />
        <ReadinessSection readiness={data.readiness} />
        <HeatSection heat={data.heat} />
        <LapsedSection items={data.lapsed} userId={userId} />
        <ScoresSection quizzes={data.quizzes} userId={userId} />
      </div>
    </main>
  );
}
