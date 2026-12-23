"use client";

import { useCallback, useEffect, useState } from "react";
import { SectionTitle } from "@/ui/SectionTitle";
import { Notice } from "@/ui/Notice";
import { Panel } from "@/ui/Panel";
import { Button } from "@/ui/Button";
import { clearRecordingsForUser, countRecordings } from "@/lib/recording/store";
import { useCurrentUserId } from "@/components/auth/current-user";

/** Mục "Ghi âm luyện nói" của Cài đặt: số bản đang lưu trên máy và nút xóa hết. */
export function RecordingSettings() {
  const userId = useCurrentUserId();
  const [count, setCount] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(false);

  const refresh = useCallback(() => {
    if (userId) void countRecordings(userId).then(setCount);
  }, [userId]);
  useEffect(() => {
    refresh();
  }, [refresh]);

  async function clearAll() {
    if (!userId) return;
    setError(false);
    try {
      await clearRecordingsForUser(userId);
      setConfirming(false);
      refresh();
    } catch {
      setError(true);
    }
  }

  return (
    <section aria-labelledby="rec-h" className="flex flex-col gap-4">
      <SectionTitle id="rec-h">Ghi âm luyện nói</SectionTitle>
      <Panel>
        <p className="text-base" data-testid="rec-count">
          {count === null ? "Đang đếm bản ghi…" : `Đang lưu ${count} bản ghi âm trên máy này.`}
        </p>
        <p className="mt-1 text-[14px] leading-[1.5] text-ink-2">
          Bản ghi chỉ nằm trong trình duyệt của bạn, không tải lên. Tối đa 60 bản, bản cũ nhất tự bị xóa khi đầy.
        </p>
        {error ? (
          <Notice tone="error" className="mt-3">
            Chưa xóa được. Hãy thử lại.
          </Notice>
        ) : null}
        {confirming ? (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <p className="text-base font-medium">Xóa {count ?? 0} bản ghi? Không thể hoàn tác.</p>
            <Button variant="danger" onClick={() => void clearAll()}>
              Xóa hết
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Hủy
            </Button>
          </div>
        ) : (
          userId && count ? (
            <Button variant="danger" className="mt-4" onClick={() => setConfirming(true)}>
              Xóa mọi bản ghi âm trên máy này
            </Button>
          ) : null
        )}
      </Panel>
    </section>
  );
}
