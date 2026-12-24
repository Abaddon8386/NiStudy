"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCurrentUserId } from "@/components/auth/current-user";
import { SkyScene, skyBase } from "@/components/sky/SkyScene";
import { phaseIsDark } from "@/components/sky/day-phase";
import { useDayPhase } from "@/components/sky/use-day-phase";
import { useLive } from "@/components/sky/use-live";
import { msUntilDayEnd } from "@/lib/domain/study-day";
import { deviceTimeZone } from "@/lib/learning/api";
import { loadDashboard } from "@/lib/learning/dashboard";
import { usePendingCount } from "@/lib/learning/outbox";
import {
  buildDashboardView,
  shouldStamp,
  studyGrid,
  type DashboardData,
  type DashboardView,
} from "@/lib/domain/dashboard-view";
import { BetaNote } from "./beta-note";
import { LessonContinue } from "./lesson-continue";
import { loadTodayDone } from "@/lib/learning/today-done";
import { buildTodayPath, suggestedSkill, type PathExtra } from "./today-path";
import { TodayPath } from "./today-path-view";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Mark } from "@/ui/Mark";
import { Notice } from "@/ui/Notice";
import { CountUp } from "@/ui/motion/CountUp";
import { SkillTile } from "@/ui/SkillTile";
import { skillById, type SkillId } from "@/ui/skills";
import { Reveal } from "@/ui/motion/Reveal";
import { useInView } from "@/ui/motion/use-in-view";
import "./dashboard.css";
import "./path.css";

interface Loaded {
  data: DashboardData;
  today: string;
  /** Dấu triện hôm nay đóng lần đầu trong ngày (vừa học xong). */
  fresh: boolean;
}

const STAMP_KEY_PREFIX = "nihongo:home-stamped:";
const nf = new Intl.NumberFormat("vi-VN");
// Độ nghiêng của từng dấu triện (cố định theo vị trí để không nhảy giữa các lần vẽ).
const ROTS = [-8, 5, -3, 9, -6, 2, 7, -10, 4, -2, 8, -5, 3, -9, 6, -4, 10, -1];

function readStamped(userId: string): string | null {
  try {
    return localStorage.getItem(`${STAMP_KEY_PREFIX}${userId}`);
  } catch {
    return null;
  }
}
function writeStamped(userId: string, today: string) {
  try {
    localStorage.setItem(`${STAMP_KEY_PREFIX}${userId}`, today);
  } catch {
    /* không lưu được thì lần sau đóng lại, không sao */
  }
}

function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("vi-VN", { timeZone: "UTC", ...opts }).format(new Date(`${iso}T00:00:00Z`));
}

function accessibleHeadline(v: DashboardView): string {
  if (v.done) return "Hôm nay đã xong";
  return `Hôm nay: ${v.total} thẻ, khoảng ${v.minutes} phút`;
}

/** H1 hai dòng đặt trong cảnh trời; trình đọc màn hình nghe một câu liền (bản sr-only). Đêm: chữ sáng, vệt vàng đặc. */
function Headline({ view, dark }: { view: DashboardView | null; dark: boolean }) {
  const cls = "text-[30px] leading-[1.15] min-[400px]:text-[34px] font-extrabold tracking-[-0.5px] lg:text-[52px] lg:leading-[1.08]";
  if (!view) return <h1 className={cls}>Hôm nay</h1>;
  return (
    <h1 className={cls}>
      <span className="sr-only">{accessibleHeadline(view)}</span>
      <span aria-hidden="true" className="dash-line block">
        Hôm nay
      </span>
      <span aria-hidden="true" className="dash-line block" style={{ "--i": 1 } as CSSProperties}>
        {view.done ? (
          <span className="text-ink">
            <Mark solid={dark}>đã xong.</Mark>
          </span>
        ) : (
          <>
            {nf.format(view.total)} thẻ,{" "}
            <span className="text-ink">
              <Mark solid={dark}>{`khoảng ${view.minutes} phút.`}</Mark>
            </span>
          </>
        )}
      </span>
    </h1>
  );
}

function Skeleton() {
  return (
    <div aria-busy="true" aria-label="Đang tải số liệu" className="flex flex-col gap-6">
      <div className="h-[200px] rounded-[28px] bg-hair lg:h-[150px]" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-6 lg:gap-6">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-[128px] rounded-[22px] bg-hair lg:h-[168px]" />
        ))}
      </div>
    </div>
  );
}

/** Thanh tiến độ thẻ mới: chạy từ 0 tới giá trị khi vào khung nhìn. */
function NewBar({ pct, done, goal }: { pct: number; done: number; goal: number }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <div
      ref={ref}
      role="progressbar"
      aria-label="Thẻ mới hôm nay"
      aria-valuemin={0}
      aria-valuemax={goal}
      aria-valuenow={Math.min(done, goal)}
      className="h-3 overflow-hidden rounded-full border-2 border-ink bg-washi"
    >
      <div className="dash-bar h-full rounded-full bg-teal" style={{ width: `${inView ? pct : 0}%` }} />
    </div>
  );
}

function SealGlyph({ className, style, fresh }: { className: string; style?: CSSProperties; fresh?: boolean }) {
  return (
    <span
      aria-hidden="true"
      lang="ja"
      data-fresh={fresh ? "" : undefined}
      style={style}
      className={`dash-seal inline-flex items-center justify-center rounded-full bg-seal font-kanji font-semibold text-white shadow-[inset_0_0_0_2px_var(--seal-edge)] ${className}`}
    >
      学
    </span>
  );
}

/** Khối nổi dưới cảnh trời: số thẻ, thẻ mới, nút Bắt đầu ôn (hoặc trạng thái đã xong). */
function HeroPanel({ view, studiedToday, fresh }: { view: DashboardView; studiedToday: boolean; fresh: boolean }) {
  const panel =
    "dash-panel slab relative z-10 mx-3 -mt-10 rounded-[28px] bg-paper p-5 lg:mx-0 lg:-mt-24 lg:ml-10 lg:w-fit lg:max-w-[880px] lg:p-7";
  if (view.done) {
    return (
      <div className={`${panel} flex flex-col gap-5 sm:flex-row sm:items-center lg:gap-8`}>
        {studiedToday ? (
          <span
            aria-hidden="true"
            lang="ja"
            data-fresh={fresh ? "" : undefined}
            className="dash-seal-big inline-flex size-28 shrink-0 -rotate-8 items-center justify-center rounded-full bg-seal font-kanji text-[60px] font-semibold text-white shadow-[inset_0_0_0_4px_var(--seal-edge)] lg:size-36 lg:text-[76px]"
          >
            学
          </span>
        ) : (
          <p className="text-[96px] leading-[0.95] font-extrabold tracking-[-2px] tabular-nums">0</p>
        )}
        <div>
          <p className="text-[28px] leading-[1.2] font-extrabold lg:text-[34px]">Xong rồi. Hẹn mai.</p>
          <p className="mt-2 text-base">Không còn thẻ nào cần ôn hôm nay.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button href="/kana" variant="secondary" size="lg">
              Ôn thêm kana
            </Button>
          </div>
        </div>
      </div>
    );
  }
  const p = view.newProgress;
  return (
    <div className={`${panel} flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-9`}>
      <div className="flex items-center gap-3">
        <p className="text-[96px] leading-[0.85] font-extrabold tracking-[-3px] tabular-nums lg:text-[112px]">
          <CountUp value={view.dueToday} />
        </p>
        <p className="text-[20px] leading-[1.2] font-bold lg:text-[22px]">
          <span className="block">thẻ </span>
          <span className="whitespace-nowrap">cần ôn</span>
        </p>
      </div>
      <div className="min-w-0 lg:w-[220px]">
        <p className="text-[18px] font-bold tabular-nums">+ {nf.format(view.newRemaining)} thẻ mới</p>
        <div className="mt-2">
          <NewBar pct={p.pct} done={p.done} goal={p.goal} />
          <p className="mt-1.5 text-base text-ink-2 tabular-nums">
            {nf.format(p.done)} / {nf.format(p.goal)} thẻ mới
          </p>
        </div>
      </div>
      <Button href="/on-tap" variant="lift" size="xl" className="w-full lg:w-auto lg:min-w-[240px]">
        Bắt đầu ôn
      </Button>
    </div>
  );
}

function StudyDays({ d, today, fresh }: { d: DashboardData; today: string; fresh: boolean }) {
  const grid = d.studyDays ? studyGrid(d.studyDays, today, d.studiedToday) : null;
  const [ref, live] = useLive<HTMLDivElement>();
  let s = 0;
  return (
    <Reveal as="section" index={1} aria-labelledby="blk-days" className="dash-days col-span-2 lg:col-span-5 lg:row-span-2">
      <Card tone="slab" className="flex h-full flex-col lg:p-7">
        <h2 id="blk-days" className="sr-only">
          Ngày học
        </h2>
        <p className="flex items-baseline gap-2">
          <span className="text-[56px] leading-none font-extrabold tracking-[-1px]">
            <CountUp value={d.totalDays} />
          </span>
          <span className="text-[20px]">ngày đã học</span>
        </p>
        <p className="mt-1 text-[14px] text-ink-2">
          {d.streak > 0 ? `Chuỗi ${nf.format(d.streak)} ngày` : "Bắt đầu chuỗi mới hôm nay"}
        </p>
        {grid && (
          <div
            ref={ref}
            data-live={live ? "" : undefined}
            role="img"
            aria-label={`Đã học ${grid.studied} trong 35 ngày gần nhất, hôm nay ${d.studiedToday ? "đã học" : "chưa học"}`}
            className="dash-grid mt-5 grid grid-cols-7 gap-x-1.5 gap-y-2 lg:mt-auto lg:pt-5"
          >
            {grid.cells.map((c, i) => {
              if (!c.studied) {
                return (
                  <span
                    key={c.date}
                    aria-hidden="true"
                    className={`dash-cell ${c.today ? "dash-cell-today" : "dash-cell-empty"}`}
                  />
                );
              }
              const style = {
                transform: `rotate(${ROTS[i % ROTS.length]}deg)`,
                "--s": s++,
              } as CSSProperties;
              return (
                <span key={c.date} aria-hidden="true" className="dash-cell">
                  <SealGlyph className="text-[15px] lg:text-[17px]" style={style} fresh={c.today && fresh} />
                </span>
              );
            })}
          </div>
        )}
      </Card>
    </Reveal>
  );
}

/** Vé tàu Shinkansen: cuống vé màu trời có chữ dọc, đường xé nét đứt, thân vé ghi số ngày còn lại. */
function Ticket({ children }: { children: ReactNode }) {
  return (
    <div className="dash-ticket slab relative flex h-full rounded-[22px] bg-[#eaf2f7]">
      <div
        aria-hidden="true"
        className="flex w-14 shrink-0 items-center justify-center rounded-l-[20px] bg-sky text-paper lg:w-16"
      >
        <span lang="ja" className="dash-vertical font-kanji text-[20px] leading-none font-semibold lg:text-[22px]">
          新幹線
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 border-l-2 border-dashed border-ink p-4 tabular-nums lg:p-6">
        {children}
      </div>
      <span aria-hidden="true" className="dash-notch dash-notch-t" />
      <span aria-hidden="true" className="dash-notch dash-notch-b" />
    </div>
  );
}

function ExamTile({ view, d }: { view: DashboardView; d: DashboardData }) {
  const level = d.level;
  const exam = view.exam;
  const label = "text-[14px] leading-[1.3] font-medium text-ink-2";
  const name = `Thi JLPT${level ? ` ${level}` : ""}`;
  const wrap = "col-span-2 lg:col-span-7";
  if (!exam) {
    return (
      <Reveal index={2} className={wrap}>
        <Ticket>
          <p className={label}>{name}</p>
          <Link
            href="/cai-dat"
            className="inline-flex min-h-11 items-center text-[18px] leading-[1.25] font-bold underline decoration-2 underline-offset-4"
          >
            Đặt ngày thi để đếm ngược
          </Link>
        </Ticket>
      </Reveal>
    );
  }
  return (
    <Reveal as="section" index={2} aria-labelledby="blk-exam" className={wrap}>
      <Ticket>
        <h2 id="blk-exam" className={label}>
          {exam.kind === "days" ? `${name} còn` : name}
        </h2>
        {exam.kind === "days" && (
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
            <p className="text-[44px] leading-none font-extrabold lg:text-[64px]">
              <CountUp value={exam.days} />
              <small className="ml-1.5 text-[18px] font-medium">ngày</small>
            </p>
            <p className="text-base leading-[1.3] font-bold">
              {fmtDate(d.examDate ?? "", { day: "numeric", month: "numeric", year: "numeric" })}
            </p>
          </div>
        )}
        {exam.kind === "today" && <p className="text-[32px] leading-[1.15] font-extrabold">Hôm nay thi</p>}
        {exam.kind === "past" && (
          <p className="text-base">
            Ngày thi đã qua.{" "}
            <Link href="/cai-dat" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">
              Đặt ngày mới trong Cài đặt
            </Link>
          </p>
        )}
      </Ticket>
    </Reveal>
  );
}

/** Tem thư: viền răng cưa màu mận, ruột giấy; dấu bưu điện 学 đặt sau số (DOM) để số là phần aria-hidden đầu tiên. */
function XpTile({ d }: { d: DashboardData }) {
  return (
    <Reveal as="section" index={3} aria-labelledby="blk-xp" className="lg:col-span-3">
      <div className="dash-stamp h-full">
        <div className="relative flex h-full flex-col justify-between gap-2 overflow-hidden bg-washi p-4 tabular-nums lg:p-5">
          <h2 id="blk-xp" className="relative z-10 text-[14px] leading-[1.3] font-medium text-ink-2">
            Điểm XP
          </h2>
          <p className="relative z-10 text-[36px] leading-none font-extrabold min-[400px]:text-[40px] lg:text-[48px]">
            <CountUp value={d.xpTotal} />
          </p>
          <p className="relative z-10 text-base leading-[1.3] font-medium">hôm nay +{nf.format(d.xpToday)}</p>
          <span aria-hidden="true" lang="ja" className="dash-postmark font-kanji">
            学
          </span>
        </div>
      </div>
    </Reveal>
  );
}

const HOME_SKILLS: readonly SkillId[] = ["ngu-phap", "doc", "nghe", "noi", "kaiwa", "kana"];

/** Hàng ô kỹ năng: 2 cột ở điện thoại, một hàng 6 ô trên máy tính. */
function SkillsRow() {
  return (
    <Reveal as="section" index={1} aria-labelledby="blk-skills" className="col-span-2 lg:col-span-12">
      <h2 id="blk-skills" className="mb-3 text-[20px] leading-[1.2] font-extrabold lg:mb-4 lg:text-[24px]">
        Luyện theo kỹ năng
      </h2>
      <ul className="grid list-none grid-cols-2 gap-4 p-0 min-[560px]:grid-cols-3 lg:grid-cols-6 lg:gap-5">
        {HOME_SKILLS.map((id) => (
          <li key={id} className="flex">
            <SkillTile skill={skillById(id)} className="w-full" />
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

function QuizEntry() {
  return (
    <Reveal index={4} className="flex lg:col-span-4">
      <SkillTile skill={skillById("trac-nghiem")} label="Trắc nghiệm · 10 câu" tagline="Thử sức nhanh, có chấm điểm" className="w-full" />
    </Reveal>
  );
}

function PathBlock({ d, view, today }: { d: DashboardData; view: DashboardView; today: string }) {
  const userId = useCurrentUserId();
  const [extra, setExtra] = useState<PathExtra>({});
  // Tải sau khi số liệu chính đã hiện; lỗi/offline thì giữ "chưa làm", không báo lỗi.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void loadTodayDone(userId, today, suggestedSkill(today))
      .then((r) => {
        if (!cancelled) setExtra(r);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId, today, d]);
  return (
    <Reveal as="section" index={0} aria-labelledby="blk-path">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="blk-path" className="text-[20px] leading-[1.2] font-extrabold lg:text-[24px]">
          Đường đi hôm nay
        </h2>
        <p className="text-[14px] text-ink-2">Gợi ý, đi trạm nào trước cũng được</p>
      </div>
      <div className="mt-3 rounded-[28px] border-2 border-ink bg-paper px-4 py-6 lg:mt-4 lg:px-6 lg:py-7">
        <TodayPath stations={buildTodayPath(d, view, today, extra)} />
      </div>
    </Reveal>
  );
}

export function Dashboard() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const pending = usePendingCount();
  const userId = useCurrentUserId();
  const phase = useDayPhase();
  const dark = phaseIsDark(phase);
  const seq = useRef(0);
  const hasData = useRef(false);

  const retry = useCallback(() => setReloadKey((k) => k + 1), []);

  // Mở lại cửa sổ/tab: tải lại để thấy lượt ôn vừa chấm (US-10).
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") retry();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [retry]);

  // Tab mở xuyên qua ranh giới ngày học (04:00): hẹn giờ tải lại; hẹn lại mỗi khi reloadKey đổi.
  useEffect(() => {
    const t = setTimeout(retry, msUntilDayEnd(new Date(), deviceTimeZone()));
    return () => clearTimeout(t);
  }, [retry, reloadKey]);

  // Chỉ tải khi hàng chờ rỗng; hàng chờ về rỗng cũng kích hoạt tải lại.
  useEffect(() => {
    if (pending > 0) return;
    const id = ++seq.current;
    void loadDashboard().then((r) => {
      if (id !== seq.current) return;
      if (r.ok) {
        hasData.current = true;
        // Không biết người dùng thì không đóng dấu (khóa gắn userId, tránh người khác trên cùng máy thấy dấu của nhau).
        const fresh = userId ? shouldStamp(r.data.studiedToday, r.today, readStamped(userId)) : false;
        if (fresh && userId) writeStamped(userId, r.today);
        setLoaded((prev) => ({
          data: r.data,
          today: r.today,
          // Giữ hiệu ứng nếu lần tải trước của cùng ngày đã bật (tránh tắt giữa chừng khi tải lại nhanh).
          fresh: fresh || (prev?.today === r.today && prev.fresh),
        }));
        setFailed(false);
      } else if (!hasData.current) {
        setFailed(true);
      }
    });
  }, [pending, reloadKey, userId]);

  const view = loaded ? buildDashboardView(loaded.data, loaded.today) : null;
  const d = loaded?.data;

  return (
    <main id="noi-dung" tabIndex={-1} className="dash flex flex-col gap-8 px-4 py-5 lg:gap-10 lg:px-8 lg:py-8">
      <section aria-label="Ôn hôm nay" className="dash-hero">
        <div
          className="dash-band relative isolate h-[320px] overflow-hidden rounded-[32px] border-2 border-ink lg:h-[380px]"
          style={{ backgroundColor: skyBase(phase) }}
        >
          <SkyScene phase={phase} rest={!!view?.done} className="absolute inset-0 -z-10" />
          <header className={`px-5 pt-5 lg:px-10 lg:pt-9 ${dark ? "text-paper" : "text-ink"}`}>
            <p className="min-h-6 text-base font-medium first-letter:uppercase">
              {loaded ? fmtDate(loaded.today, { weekday: "long", day: "numeric", month: "numeric", year: "numeric" }) : null}
            </p>
            <Headline key={view ? accessibleHeadline(view) : "loading"} view={view} dark={dark} />
            {pending > 0 && (
              <Notice tone="info" className="mt-3 w-fit py-2 text-[14px] text-ink tabular-nums">
                Đang đồng bộ {nf.format(pending)} lượt ôn
              </Notice>
            )}
          </header>
        </div>
        {view && d && loaded ? <HeroPanel view={view} studiedToday={d.studiedToday} fresh={loaded.fresh} /> : null}
      </section>

      {!loaded && !failed && <Skeleton />}

      {!loaded && failed && (
        <div className="flex flex-col gap-4">
          <Notice tone="error">Chưa tải được số liệu. Bạn vẫn có thể bắt đầu ôn.</Notice>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button variant="secondary" onClick={retry}>
              Thử lại
            </Button>
            <Button href="/on-tap" variant="primary">
              Bắt đầu ôn
            </Button>
          </div>
        </div>
      )}

      {view && d && loaded && <PathBlock d={d} view={view} today={loaded.today} />}

      {view && d && loaded && <LessonContinue level={d.level} />}

      <BetaNote />

      {view && d && loaded && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-12 lg:gap-6">
          <SkillsRow />
          <StudyDays d={d} today={loaded.today} fresh={loaded.fresh} />
          <ExamTile view={view} d={d} />
          <XpTile d={d} />
          <QuizEntry />
        </div>
      )}

      <p className="text-base text-ink-2">
        <a className="inline-flex min-h-11 items-center underline underline-offset-4" href="/nguon-du-lieu">
          Nguồn dữ liệu và giấy phép
        </a>
      </p>
    </main>
  );
}
