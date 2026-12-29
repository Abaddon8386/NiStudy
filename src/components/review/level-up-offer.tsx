"use client";

import { useState } from "react";
import { updateProfile, type Level } from "@/lib/profile/settings";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";

export interface LevelOfferState {
  level: Level;
  /** Không còn thẻ mới nào của cấp (FR-06). */
  exhausted: boolean;
}

/**
 * Đề nghị chuyển cấp khi hết thẻ mới mọi loại (FR-06, UC-03 5a). N5: nút "Chuyển sang N4"; N4: chỉ báo đã học hết,
 * và chỉ ở màn hết thẻ (`explainDone`) để không lặp lại mỗi ngày.
 * Đổi cấp xong thì tải cứng `/on-tap` để hàng chờ lấy thẻ N4.
 */
export function LevelUpOffer({ offer, explainDone = false }: { offer: LevelOfferState | null; explainDone?: boolean }) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState(false);

  if (!offer || !offer.exhausted) return null;

  if (offer.level === "N4") {
    if (!explainDone) return null;
    return (
      <Card tone="slab" data-testid="level-offer">
        <p className="text-base">Bạn đã học hết nội dung N4 hiện có. Thẻ đã học vẫn đến hạn để ôn.</p>
      </Card>
    );
  }

  async function upgrade() {
    setSaving(true);
    setFailed(false);
    const r = await updateProfile({ level: "N4" });
    setSaving(false);
    if (r.ok) setDone(true);
    else setFailed(true);
  }

  return (
    <Card tone="slab" data-testid="level-offer">
      {done ? (
        <div role="status" className="flex flex-col gap-3">
          <p className="text-base">Đã chuyển sang N4. Thẻ đã học vẫn đến hạn như cũ.</p>
          <div>
            {/* Tải cứng có chủ ý: đang ở /on-tap nên điều hướng mềm không dựng lại hàng chờ. */}
            {/* eslint-disable-next-line @next/next/no-location-assign-relative-destination */}
            <Button variant="lift" onClick={() => window.location.assign("/on-tap")}>
              Học thẻ N4 ngay
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-base">Bạn đã học hết thẻ mới của N5.</p>
          {failed ? (
            <p role="alert" className="text-base font-bold text-bad">
              Chưa chuyển được cấp. Bạn thử lại nhé.
            </p>
          ) : null}
          <div>
            <Button variant="lift" loading={saving} onClick={() => void upgrade()}>
              Chuyển sang N4
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
