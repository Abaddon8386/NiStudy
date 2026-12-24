"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import "./shell.css";
import { SkyStrip } from "@/components/sky/SkyScene";
import { useDayPhase } from "@/components/sky/use-day-phase";
import { dueBadgeText, newRingFraction, type NavStats } from "@/lib/domain/nav-stats";
import { Logo } from "@/ui/Logo";
import { skillById, toneClass, toneEdge, type SkillId, type SkillTone } from "@/ui/skills";
import { useNavStats } from "./use-nav-stats";

interface NavItem {
  href: string;
  label: string;
  glyph: string;
  tone: SkillTone;
  /** Đường dẫn khác cũng tính là "đang ở mục này" (vd. mục Học gồm các kỹ năng). */
  also?: readonly string[];
}

const fromSkill = (id: SkillId, also?: readonly string[]): NavItem => {
  const s = skillById(id);
  return { href: s.href, label: s.label, glyph: s.glyph, tone: s.tone, also };
};

/** Thi thử và Thống kê là một phần của tab Kiểm tra. */
const QUIZ_ALSO = ["/thi-thu", "/thong-ke"] as const;

const HOME: NavItem = { href: "/", label: "Hôm nay", glyph: "日", tone: "marker" };
const SETTINGS: NavItem = { href: "/cai-dat", label: "Cài đặt", glyph: "設", tone: "ink" };

/**
 * Thanh bên máy tính (≥1024px): ba nhóm — hằng ngày, kỹ năng, cài đặt; mỗi mục có ô glyph màu theo kỹ năng.
 * Hôm nay dùng marker (mặt trời 日) để khác logo và Kiểm tra (đỏ seal như mọi nơi trong app).
 */
const SIDE_GROUPS: readonly { heading?: string; items: readonly NavItem[] }[] = [
  {
    heading: "Hằng ngày",
    items: [HOME, fromSkill("on-tap"), fromSkill("trac-nghiem", QUIZ_ALSO)],
  },
  {
    heading: "Kỹ năng",
    items: [
      fromSkill("lo-trinh"),
      fromSkill("ngu-phap"),
      fromSkill("doc"),
      fromSkill("nghe"),
      fromSkill("noi"),
      fromSkill("kaiwa"),
      { ...fromSkill("kana"), label: "Bảng kana" },
      // Máy tính không có mục "Học" ở thanh đáy: lối vào các trang chỉ có ô ở /hoc (luyện từ, đã lưu, ôn lỗi sai).
      { href: "/hoc", label: "Tất cả bài học", glyph: "学", tone: "teal", also: ["/luyen-tu", "/da-luu", "/on-loi-sai"] },
    ],
  },
  { items: [SETTINGS] },
];

const LEARN_PATHS = ["/hoc", "/ngu-phap", "/doc", "/nghe", "/noi", "/kaiwa", "/kana", "/lo-trinh"] as const;

/** Thanh đáy điện thoại: 4 mục, glyph nhỏ + nhãn ngắn một dòng. "Cài đặt" nằm ở header. */
const BOTTOM_NAV: readonly NavItem[] = [
  HOME,
  fromSkill("on-tap"),
  { href: "/hoc", label: "Học", glyph: "学", tone: "teal", also: LEARN_PATHS },
  fromSkill("trac-nghiem", QUIZ_ALSO),
];

/** Chế độ tập trung (docs/03-design.md 3.4): không điều hướng chung, trang tự có nút thoát. */
const FOCUS_PATHS = ["/on-tap", "/trac-nghiem", "/khoi-dau"];

function isActive(item: Pick<NavItem, "href" | "also">, pathname: string) {
  const match = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  return match(item.href) || (item.also ?? []).some(match);
}

/** Ô glyph vuông bo tròn; `size` theo ngữ cảnh. `onTone`: mục đang chọn đã có nền màu kỹ năng nên glyph nằm trên nền giấy. */
function GlyphTile({ item, className, active, onTone }: { item: NavItem; className: string; active?: boolean; onTone?: boolean }) {
  return (
    <span
      aria-hidden="true"
      lang="ja"
      className={`inline-flex shrink-0 items-center justify-center font-kanji leading-none font-semibold ${
        onTone ? "bg-paper text-ink" : active === false ? "bg-hair text-ink" : toneClass[item.tone]
      } ${className}`}
    >
      {item.glyph}
    </span>
  );
}

/** Huy hiệu số thẻ đến hạn. `onTone`: mục đang chọn có nền màu nên huy hiệu đổi sang nền giấy. */
function DueBadge({ text, onTone, className }: { text: string; onTone?: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-testid="due-badge"
      className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full border-2 px-1.5 text-[14px] leading-none font-bold tabular-nums ${
        onTone ? "border-ink bg-paper text-ink" : "border-paper bg-seal text-paper"
      } ${className ?? ""}`.trim()}
    >
      {text}
    </span>
  );
}

/** Vòng tiến độ thẻ mới hôm nay: cung tô theo tỉ lệ, kèm "3/10" ≥14px. Màu theo chữ của mục (currentColor). */
function NewRing({ done, goal, fraction }: { done: number; goal: number; fraction: number }) {
  const r = 8;
  const c = 2 * Math.PI * r;
  return (
    <span aria-hidden="true" title={`Thẻ mới hôm nay: ${done}/${goal}`} data-testid="new-ring" className="ml-auto inline-flex items-center gap-1 text-[14px] leading-none font-bold tabular-nums">
      <svg viewBox="0 0 22 22" width="20" height="20" focusable="false" className="-rotate-90">
        <circle cx="11" cy="11" r={r} fill="none" stroke="currentColor" strokeOpacity="0.28" strokeWidth="3.5" />
        <circle
          cx="11"
          cy="11"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - fraction)}
        />
      </svg>
      {done}/{goal}
    </span>
  );
}

/** Khối logo trên thanh bên: dải trời theo giờ làm nền, logo trong chip giấy, chuỗi ngày và XP hôm nay bên dưới. */
function SideBrand({ stats }: { stats: NavStats | null }) {
  const phase = useDayPhase();
  const lines = stats
    ? [
        stats.streak > 0 ? { k: "streak", label: "Chuỗi", value: `${stats.streak} ngày` } : null,
        { k: "xp", label: "XP hôm nay", value: String(stats.xpToday) },
      ].filter((x): x is { k: string; label: string; value: string } => x !== null)
    : [];
  return (
    <div data-testid="side-brand" className="overflow-hidden rounded-2xl border-2 border-ink bg-paper">
      <div className="relative h-[84px]">
        <SkyStrip phase={phase} className="absolute inset-0 h-full" />
        <span className="absolute bottom-2 left-2 inline-flex items-center rounded-full border-2 border-ink bg-paper py-0.5 pr-3 pl-0.5">
          <Logo />
        </span>
      </div>
      {lines.length > 0 ? (
        <dl data-testid="side-stats" className="m-0 flex flex-col gap-0.5 border-t-2 border-ink px-3 py-2 text-[14px] leading-[1.4]">
          {lines.map((l) => (
            <div key={l.k} className="flex items-baseline justify-between gap-2">
              <dt className="text-ink-2">{l.label}</dt>
              <dd className="m-0 font-bold tabular-nums">{l.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}

/**
 * Khung của nhóm (app): từ 1024px là thanh bên trái 224px, nội dung trên nền ground (không có panel trắng lồng);
 * dưới 1024px là cột 480px trắng, header (logo + Cài đặt) và thanh điều hướng đáy cố định (docs/03-design.md mục 3).
 * v3: khối logo có dải trời theo giờ + chuỗi ngày/XP; mục đang chọn là thẻ lún (.press-3d) màu kỹ năng;
 * Ôn tập có huy hiệu số thẻ đến hạn, Hôm nay có vòng thẻ mới; trang Hôm nay nền giấy washi. Số liệu lấy từ
 * get_dashboard (use-nav-stats), thiếu thì ẩn. Nhấn mục điều hướng lún 80ms (shell.css).
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const focus = FOCUS_PATHS.includes(pathname);
  const stats = useNavStats(focus);
  if (focus) return <>{children}</>;
  const settingsActive = isActive(SETTINGS, pathname);
  const home = pathname === "/";
  const badge = stats ? dueBadgeText(stats.due) : null;
  const ring = stats ? newRingFraction(stats.newDone, stats.newGoal) : null;

  return (
    <>
      <aside data-app-side className="fixed inset-y-0 left-0 z-20 hidden w-56 flex-col overflow-y-auto px-4 py-6 lg:flex">
        <SideBrand stats={stats} />
        <nav aria-label="Điều hướng chính" className="mt-5">
          {SIDE_GROUPS.map((group, g) => (
            <div key={g} className={g > 0 ? "mt-3 border-t-2 border-hair pt-3" : undefined}>
              {group.heading ? (
                <p id={`nav-group-${g}`} className="mb-1 px-3 text-[14px] leading-[1.4] font-bold text-ink-2">
                  {group.heading}
                </p>
              ) : null}
              <ul aria-labelledby={group.heading ? `nav-group-${g}` : undefined} className="m-0 flex list-none flex-col gap-1.5 p-0">
                {group.items.map((n) => {
                  const active = isActive(n, pathname);
                  const isReview = n.href === "/on-tap";
                  const isHome = n.href === "/";
                  const showBadge = isReview && badge !== null;
                  const showRing = isHome && stats !== null && ring !== null;
                  const descId = showBadge ? "nav-due-desc" : showRing ? "nav-new-desc" : undefined;
                  return (
                    <li key={n.href}>
                      <Link
                        href={n.href}
                        aria-current={active ? "page" : undefined}
                        aria-describedby={descId}
                        style={active ? ({ "--press-edge": toneEdge[n.tone] } as React.CSSProperties) : undefined}
                        className={`flex min-h-12 items-center gap-2.5 rounded-2xl border-2 py-1 pr-2 pl-1 text-base whitespace-nowrap ${
                          active
                            ? `press-3d border-ink ${toneClass[n.tone]} font-bold`
                            : "nav-press border-transparent font-medium hover:bg-hair"
                        }`}
                      >
                        <GlyphTile item={n} onTone={active} className="size-9 rounded-full text-[18px]" />
                        {showRing ? (
                          <span className="flex flex-col leading-[1.15]">
                            {n.label}
                            <span aria-hidden="true" className="text-[14px] font-medium">thẻ mới</span>
                          </span>
                        ) : (
                          n.label
                        )}
                        {showBadge ? <DueBadge text={badge} onTone={active} className="ml-auto" /> : null}
                        {showRing ? <NewRing done={stats.newDone} goal={stats.newGoal} fraction={ring} /> : null}
                      </Link>
                      {showBadge ? (
                        <span id="nav-due-desc" className="sr-only">
                          {stats?.due} thẻ đến hạn hôm nay
                        </span>
                      ) : null}
                      {showRing ? (
                        <span id="nav-new-desc" className="sr-only">
                          Đã học {stats.newDone} trên {stats.newGoal} thẻ mới hôm nay
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      <div data-app-pad className="lg:pl-56">
        <div data-app-body className={`mx-auto min-h-dvh w-full max-w-[480px] pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:max-w-none lg:pb-0 ${
            home ? "bg-washi" : "bg-paper lg:bg-ground"
          }`}>
          <header className="flex h-14 items-center justify-between px-4 min-[480px]:px-5 lg:hidden">
            <Logo />
            <Link
              href="/cai-dat"
              aria-current={settingsActive ? "page" : undefined}
              className={`-mr-2 inline-flex min-h-11 items-center rounded-full px-4 text-base ${
                settingsActive ? "bg-ink font-bold text-paper" : "font-medium text-ink hover:bg-hair"
              }`}
            >
              Cài đặt
            </Link>
          </header>
          <div className="mx-auto w-full lg:max-w-[1100px]">{children}</div>
        </div>
      </div>

      <nav
        aria-label="Điều hướng chính"
        data-app-bottom-nav
        className="fixed inset-x-0 bottom-0 z-20 border-t border-hair bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="mx-auto flex max-w-[480px] list-none gap-1 px-3 pt-1.5 pb-2">
          {BOTTOM_NAV.map((n) => {
            const active = isActive(n, pathname);
            const showBadge = n.href === "/on-tap" && badge !== null;
            return (
              <li key={n.href} className="min-w-0 flex-1">
                <Link
                  href={n.href}
                  aria-current={active ? "page" : undefined}
                  aria-describedby={showBadge ? "nav-due-desc-m" : undefined}
                  className={`nav-press flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-1 py-1 text-center text-[14px] leading-[1.2] whitespace-nowrap ${
                    active ? `border-ink ${toneClass[n.tone]} font-bold` : "border-transparent font-medium hover:bg-hair"
                  }`}
                >
                  <span className="relative inline-flex">
                    <GlyphTile item={n} active={active} onTone={active} className="size-8 rounded-full text-[18px]" />
                    {showBadge ? <DueBadge text={badge} onTone={active} className="absolute -top-2 -right-4" /> : null}
                  </span>
                  {n.label}
                </Link>
                {showBadge ? (
                  <span id="nav-due-desc-m" className="sr-only">
                    {stats?.due} thẻ đến hạn hôm nay
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
