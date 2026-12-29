import Link from "next/link";
import { EmptyState } from "@/ui/EmptyState";
import { Button } from "@/ui/Button";
import { LevelUpOffer, type LevelOfferState } from "./level-up-offer";
import { skillById, toneClass, type SkillId } from "@/ui/skills";

const NEXT: SkillId[] = ["doc", "nghe", "trac-nghiem"];

/**
 * Trạng thái "hết thẻ" của phiên ôn: tranh sẵn có + hành động tiếp theo.
 * Hàng chờ chỉ có thẻ đến hạn tính đến hết hôm nay nên không biết giờ có thẻ kế tiếp: không nêu ngày giờ.
 */
export function ReviewEmpty({ levelOffer = null }: { levelOffer?: LevelOfferState | null }) {
  return (
    <main
      id="noi-dung"
      tabIndex={-1}
      className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col justify-center gap-6 bg-ground px-4 py-6 lg:max-w-[640px] lg:px-0"
    >
      <h1 className="sr-only">Phiên ôn</h1>
      <EmptyState
        scene="on-tap"
        title="Hôm nay không còn thẻ cần ôn."
        body="Bạn đã ôn xong phần của hôm nay. Học thêm bài mới hoặc quay lại vào ngày mai."
        action={
          <div className="flex flex-wrap gap-3">
            <Button href="/hoc">Học bài mới</Button>
            <Button href="/" variant="secondary">
              Về Hôm nay
            </Button>
          </div>
        }
      />
      <LevelUpOffer offer={levelOffer} explainDone />
      <section aria-labelledby="empty-next">
        <h2 id="empty-next" className="text-[14px] font-bold text-ink-2">
          Luyện thêm trong lúc chờ
        </h2>
        <ul data-testid="empty-next" className="mt-2 grid gap-3 sm:grid-cols-3">
          {NEXT.map((id) => {
            const s = skillById(id);
            return (
              <li key={id}>
                <Link
                  href={s.href}
                  className="flex min-h-16 items-center gap-3 rounded-2xl border-2 border-ink bg-paper px-3 py-2"
                >
                  <span
                    aria-hidden="true"
                    lang="ja"
                    className={`font-jp flex size-10 shrink-0 items-center justify-center rounded-xl text-[22px] leading-none font-bold ${toneClass[s.tone]}`}
                  >
                    {s.glyph}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-base leading-tight font-bold">{s.label}</span>
                    <span className="block text-[14px] leading-tight text-ink-2">{s.tagline}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
