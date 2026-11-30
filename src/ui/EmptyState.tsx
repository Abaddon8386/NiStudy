import type { ReactNode } from "react";
import { Art } from "@/components/art/Art";
import { Card } from "./Card";
import type { SkillId } from "./skills";

/**
 * Trạng thái trống: Card sand với tiêu đề, một đoạn giải thích và (tùy chọn) hành động.
 * `scene`: tranh vẽ của kỹ năng (dải trên ở điện thoại, nửa phải ở máy tính).
 */
export function EmptyState({ title, body, action, scene }: { title: string; body?: ReactNode; action?: ReactNode; scene?: SkillId }) {
  return (
    <Card tone="sand" className={`relative isolate flex flex-col items-start gap-2 overflow-hidden p-5 ${scene ? "pt-[116px] lg:min-h-[180px] lg:pt-5" : ""}`}>
      {scene ? (
        <Art scene={scene} className="art-fade-hero absolute inset-x-0 top-0 -z-10 h-[96px] lg:inset-y-0 lg:right-0 lg:left-auto lg:h-auto lg:w-[38%]" />
      ) : null}
      <div className={scene ? "lg:max-w-[58%]" : undefined}>
        <p className="text-[20px] leading-[1.25] font-bold">{title}</p>
        {body && <p className="mt-2 text-base text-ink-2">{body}</p>}
        {action && <div className="mt-4">{action}</div>}
      </div>
    </Card>
  );
}
