import type { Metadata } from "next";
import { PageHeader } from "@/ui/PageHeader";
import { SkillTile } from "@/ui/SkillTile";
import { Reveal } from "@/ui/motion/Reveal";
import { skillById, type SkillId } from "@/ui/skills";

export const metadata: Metadata = { title: "Học" };

const LEARN: readonly SkillId[] = ["ngu-phap", "doc", "nghe", "noi", "kaiwa", "kana"];

export default function LearnPage() {
  return (
    <main id="noi-dung" tabIndex={-1} className="px-4 pt-4 pb-10 lg:px-8 lg:pt-10">
      <PageHeader title="Học" mark="Học" />
      <ul className="mt-6 grid list-none grid-cols-2 gap-3 p-0 lg:mt-8 lg:grid-cols-3 lg:gap-6">
        {LEARN.map((id, i) => (
          <Reveal as="li" key={id} index={i} className="flex">
            <SkillTile skill={skillById(id)} size="lg" className="w-full" />
          </Reveal>
        ))}
      </ul>
    </main>
  );
}
