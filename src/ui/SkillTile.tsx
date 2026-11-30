import Link from "next/link";
import { Art } from "@/components/art/Art";
import { toneClass, type Skill } from "./skills";

/**
 * Ô kỹ năng: khối màu theo `tone`, chữ Nhật đại diện làm nhân vật chính, tên và câu mô tả ngắn.
 * Là liên kết (vùng bấm cả ô). `size="sm"` dùng ở trang chính, `lg` ở /hoc.
 * Phản hồi hover/nhấn ≤160ms (hover nhấc 2px, `press` thu nhỏ khi nhấn).
 * `size="lg"` có tranh vẽ của kỹ năng ở dải trên; chữ Nhật nằm trong dấu triện đè lên tranh.
 */
export function SkillTile({
  skill,
  size = "sm",
  label,
  tagline,
  taglineOnMobile = false,
  className,
}: {
  skill: Skill;
  size?: "sm" | "lg";
  /** Ghi đè tên hiển thị (vd. "Trắc nghiệm · 10 câu"). */
  label?: string;
  /** Ghi đè dòng mô tả; chuỗi rỗng thì không hiện. */
  tagline?: string;
  /** Hiện mô tả cả trên điện thoại (mặc định chỉ hiện từ 1024px ở cỡ sm). */
  taglineOnMobile?: boolean;
  className?: string;
}) {
  const text = tagline ?? skill.tagline;
  const lg = size === "lg";
  const glyph = (
    <span
      aria-hidden="true"
      lang="ja"
      className={`font-kanji leading-none font-semibold ${
        lg
          ? `absolute top-3 left-3 z-10 grid size-14 place-items-center rounded-2xl text-[34px] ring-2 ring-white/40 lg:top-5 lg:left-5 lg:size-[72px] lg:text-[44px] ${toneClass[skill.tone]}`
          : "text-[44px] lg:text-[60px]"
      }`}
    >
      {skill.glyph}
    </span>
  );
  return (
    <Link
      href={skill.href}
      className={`press relative flex overflow-hidden transition-[translate] duration-100 hover:-translate-y-0.5 flex-col justify-between rounded-[22px] focus-visible:outline-offset-4 ${toneClass[skill.tone]} ${
        lg ? "gap-4 p-5 pt-[116px] lg:p-8 lg:pt-[184px]" : "min-h-[112px] gap-2 p-4 lg:min-h-[152px]"
      } ${className ?? ""}`}
    >
      {lg ? <Art scene={skill.id} className="art-fade-b absolute inset-x-0 top-0 h-[100px] lg:h-[168px]" /> : null}
      {glyph}
      <span className="block min-w-0">
        <span className={`block leading-[1.2] font-extrabold ${lg ? "text-[22px] lg:text-[24px]" : "text-base lg:text-[18px]"}`}>
          {label ?? skill.label}
        </span>
        {text ? (
          <span className={`mt-1 text-base leading-[1.3] ${lg || taglineOnMobile ? "block" : "hidden lg:block"}`}>{text}</span>
        ) : null}
      </span>
    </Link>
  );
}
