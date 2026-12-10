"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import "./shell.css";
import { SkyStrip } from "@/components/sky/SkyScene";
import { useDayPhase } from "@/components/sky/use-day-phase";
import { Logo } from "@/ui/Logo";
import { skillById, toneClass, type SkillId, type SkillTone } from "@/ui/skills";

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

/** Thi thử là một phần của tab Kiểm tra. */
const QUIZ_ALSO = ["/thi-thu"] as const;

const HOME: NavItem = { href: "/", label: "Hôm nay", glyph: "日", tone: "seal" };
const SETTINGS: NavItem = { href: "/cai-dat", label: "Cài đặt", glyph: "設", tone: "ink" };

/** Thanh bên máy tính (≥1024px): ba nhóm — hôm nay, kỹ năng, cài đặt; mỗi mục có ô glyph màu theo kỹ năng. */
const SIDE_GROUPS: readonly (readonly NavItem[])[] = [
  [HOME, fromSkill("on-tap"), fromSkill("trac-nghiem", QUIZ_ALSO)],
  [
    fromSkill("ngu-phap"),
    fromSkill("doc"),
    fromSkill("nghe"),
    fromSkill("noi"),
    fromSkill("kaiwa"),
    { ...fromSkill("kana"), label: "Bảng kana" },
  ],
  [SETTINGS],
];

const LEARN_PATHS = ["/hoc", "/ngu-phap", "/doc", "/nghe", "/noi", "/kaiwa", "/kana"] as const;

/** Thanh đáy điện thoại: 4 mục, glyph nhỏ + nhãn ngắn một dòng. "Cài đặt" nằm ở header. */
const BOTTOM_NAV: readonly NavItem[] = [
  { href: "/", label: "Hôm nay", glyph: "日", tone: "seal" },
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

/**
 * Khung của nhóm (app): từ 1024px là thanh bên trái 224px, nội dung trên nền ground (không có panel trắng lồng);
 * dưới 1024px là cột 480px trắng, header (logo + Cài đặt) và thanh điều hướng đáy cố định (docs/03-design.md mục 3).
 * v3: trên logo có dải trời nhỏ theo giờ; mục đang chọn là khối màu kỹ năng (thanh bên: bóng lệch .slab);
 * trang Hôm nay nền giấy washi. Nhấn mục điều hướng lún 80ms (shell.css).
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const phase = useDayPhase();
  if (FOCUS_PATHS.includes(pathname)) return <>{children}</>;
  const settingsActive = isActive(SETTINGS, pathname);
  const home = pathname === "/";

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-56 flex-col overflow-y-auto px-4 py-6 lg:flex">
        <SkyStrip phase={phase} className="h-14 rounded-2xl border-2 border-ink" />
        <div className="mt-3 px-2">
          <Logo />
        </div>
        <nav aria-label="Điều hướng chính" className="mt-6">
          <ul className="flex list-none flex-col gap-1 p-0">
            {SIDE_GROUPS.flatMap((group, g) =>
              group.map((n, i) => {
                const active = isActive(n, pathname);
                return (
                  <li key={n.href} className={g > 0 && i === 0 ? "mt-3 border-t-2 border-hair pt-4" : undefined}>
                    <Link
                      href={n.href}
                      aria-current={active ? "page" : undefined}
                      className={`nav-press flex min-h-12 items-center gap-3 rounded-full border-2 py-1 pr-4 pl-1.5 text-base ${
                        active ? `slab ${toneClass[n.tone]} font-bold` : "border-transparent font-medium hover:bg-hair"
                      }`}
                    >
                      <GlyphTile item={n} onTone={active} className="size-9 rounded-full text-[18px]" />
                      {n.label}
                    </Link>
                  </li>
                );
              }),
            )}
          </ul>
        </nav>
      </aside>

      <div className="lg:pl-56">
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
            return (
              <li key={n.href} className="min-w-0 flex-1">
                <Link
                  href={n.href}
                  aria-current={active ? "page" : undefined}
                  className={`nav-press flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-1 py-1 text-center text-[14px] leading-[1.2] whitespace-nowrap ${
                    active ? `border-ink ${toneClass[n.tone]} font-bold` : "border-transparent font-medium hover:bg-hair"
                  }`}
                >
                  <GlyphTile item={n} active={active} onTone={active} className="size-8 rounded-full text-[18px]" />
                  {n.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
