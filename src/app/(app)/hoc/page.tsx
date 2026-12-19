import type { Metadata } from "next";
import Link from "next/link";
import { Art } from "@/components/art/Art";
import { PageHeader } from "@/ui/PageHeader";
import { Reveal } from "@/ui/motion/Reveal";
import { skillById, toneClass, type SkillId } from "@/ui/skills";
import "./hoc.css";

export const metadata: Metadata = { title: "Học" };

/** Cuộn tranh: mỗi kỹ năng một tấm cảnh. `big` là ô lớn của lưới bento ở máy tính. */
const SCROLL: readonly { id: SkillId; area: string; big?: boolean }[] = [
  { id: "on-tap", area: "emaki-a", big: true },
  { id: "ngu-phap", area: "emaki-b", big: true },
  { id: "lo-trinh", area: "emaki-k" },
  { id: "doc", area: "emaki-c" },
  { id: "nghe", area: "emaki-d" },
  { id: "noi", area: "emaki-e" },
  { id: "kaiwa", area: "emaki-f" },
  { id: "kana", area: "emaki-g" },
  { id: "luyen-tu", area: "emaki-h" },
  { id: "da-luu", area: "emaki-i" },
  { id: "thong-ke", area: "emaki-j" },
];

export default function LearnPage() {
  return (
    <main id="noi-dung" tabIndex={-1} className="px-4 pt-4 pb-10 lg:px-8 lg:pt-10">
      <PageHeader title="Học" mark="Học" />
      <ul className="emaki mt-6 list-none p-0 lg:mt-8">
        {SCROLL.map(({ id, area, big }, i) => {
          const s = skillById(id);
          return (
            <Reveal as="li" key={id} index={i} className={`flex ${area}`}>
              <Link
                href={s.href}
                data-skill={id}
                className={`emaki-tile press-3d relative isolate flex w-full flex-col justify-end overflow-hidden rounded-[28px] border-2 border-ink p-5 lg:p-7 ${big ? "emaki-big" : ""} ${toneClass[s.tone]}`}
              >
                <Art scene={id} className="emaki-art absolute inset-y-0 right-0 -z-10 w-[68%] art-fade-l" />
                <span
                  aria-hidden="true"
                  data-glyph={s.glyph}
                  className="emaki-glyph font-kanji pointer-events-none absolute -z-10 leading-none font-semibold select-none after:content-[attr(data-glyph)]"
                />
                <span className="block max-w-[58%] min-w-0 lg:max-w-[52%]">
                  <span className={`block leading-[1.15] font-extrabold ${big ? "text-[28px] lg:text-[40px]" : "text-[24px] lg:text-[28px]"}`}>{s.label}</span>
                  <span className="mt-1 block text-base leading-[1.35] font-medium">{s.tagline}</span>
                </span>
                <span
                  aria-hidden="true"
                  className="emaki-go absolute right-4 bottom-4 grid size-11 place-items-center rounded-full border-2 border-ink bg-paper text-[20px] font-bold text-ink lg:right-6 lg:bottom-6"
                >
                  →
                </span>
              </Link>
            </Reveal>
          );
        })}
      </ul>
    </main>
  );
}
