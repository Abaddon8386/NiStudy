"use client";

import { useEffect, useState } from "react";
import { Button } from "@/ui/Button";
import { EmptyState } from "@/ui/EmptyState";
import { Notice } from "@/ui/Notice";
import { getKaiwa, type KaiwaScript } from "@/lib/learning/kaiwa";
import { RecordControls, recordingKey } from "@/lib/recording";
import { useCurrentUserId } from "@/components/auth/current-user";
import { KaiwaPlayer, type RenderRecord } from "./kaiwa-player";

/** "Ghi lại câu này": ghi âm cục bộ qua module dùng chung (source = 'kaiwa'). */
const recordSlot: RenderRecord = (ctx) => <KaiwaRecord {...ctx} />;

function KaiwaRecord({ itemId, lineIndex, text, rate, clipUrl }: { itemId: string; lineIndex: number; text: string; rate: number; clipUrl?: string | null }) {
  const userId = useCurrentUserId();
  const recordKey = userId ? recordingKey(userId, "kaiwa", itemId, lineIndex) : null;
  return (
    <div>
      <p className="mb-2 text-[14px] font-bold text-ink-2">Ghi lại câu này</p>
      <RecordControls key={recordKey ?? "none"} recordKey={recordKey} compare={{ text, rate, clipUrl }} />
    </div>
  );
}

const wrap = "flex flex-col px-4 pt-4 pb-8 lg:px-10 lg:pt-10";

/** Tải một kịch bản rồi hiện trình chơi. `renderRecord`: chỗ cắm ghi âm (xem kaiwa-player). */
export function KaiwaDetail({ id, renderRecord }: { id: string; renderRecord?: RenderRecord }) {
  const [script, setScript] = useState<KaiwaScript | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  function load() {
    setFailed(false);
    setScript(undefined);
    getKaiwa(id)
      .then(setScript)
      .catch(() => setFailed(true));
  }
  useEffect(() => {
    // Tải nội dung khi vào trang hoặc đổi kịch bản.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (failed) {
    return (
      <main id="noi-dung" tabIndex={-1} className={wrap}>
        <h1 className="sr-only">Kaiwa</h1>
        <Notice tone="error">Chưa tải được kịch bản.</Notice>
        <div className="mt-3 flex gap-3">
          <Button onClick={load}>Thử lại</Button>
          <Button href="/kaiwa" variant="ghost">
            Về danh sách
          </Button>
        </div>
      </main>
    );
  }
  if (script === undefined) {
    return (
      <main id="noi-dung" tabIndex={-1} className={wrap} aria-busy="true">
        <h1 className="sr-only">Kaiwa</h1>
        <p role="status" className="text-center text-base text-ink-2">
          Đang tải…
        </p>
      </main>
    );
  }
  if (!script || script.turns.length === 0) {
    return (
      <main id="noi-dung" tabIndex={-1} className={wrap}>
        <h1 className="sr-only">Kaiwa</h1>
        <EmptyState
          title="Không tìm thấy kịch bản này"
          body="Kịch bản có thể chưa được duyệt hoặc đường dẫn không đúng."
          action={<Button href="/kaiwa">Về danh sách</Button>}
        />
      </main>
    );
  }
  return <KaiwaPlayer key={script.id} script={script} renderRecord={renderRecord ?? recordSlot} />;
}
