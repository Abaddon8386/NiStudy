"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { flushOutbox, hydrateOutbox, pendingNow } from "@/lib/learning/outbox";
import { clearLocalData } from "@/lib/offline/clear-local-data";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/ui/Button";
import { useCurrentUserId } from "./current-user";
import { clearLocalAuthCookies } from "./offline-user";

/** signOut chờ đọc phiên (offline lúc token hết hạn: auth-js thử làm mới tới ~25s); quá hạn thì tự xóa phiên cục bộ. */
const SIGN_OUT_WAIT_MS = 3000;

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [unsent, setUnsent] = useState<number | null>(null);
  // Người dùng AuthGuard đã xác nhận (có cả khi offline mà token hết hạn: getSession trả null).
  const guardUserId = useCurrentUserId();

  async function signOut() {
    setPending(true);
    // Lấy id TRƯỚC khi đăng xuất: dọn dữ liệu cục bộ chỉ của tài khoản này.
    let userId: string | null = guardUserId;
    if (!userId) {
      try {
        userId = (await createClient().auth.getSession()).data.session?.user.id ?? null;
      } catch {
        /* chưa rõ người dùng: clearLocalData chỉ dọn bộ nhớ */
      }
    }
    // scope local: xóa phiên ở thiết bị này. Offline lúc token hết hạn auth-js không xóa được phiên (lỗi mạng khi
    // đọc phiên) hoặc chờ lâu: khi đó tự xóa cookie phiên để lần mở sau (kể cả offline) không còn vào được app.
    let removed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const r = await Promise.race([
        createClient().auth.signOut({ scope: "local" }),
        new Promise<null>((res) => {
          timer = setTimeout(() => res(null), SIGN_OUT_WAIT_MS);
        }),
      ]);
      removed = r !== null && !r.error;
    } catch {
      /* xử lý như thất bại */
    } finally {
      clearTimeout(timer);
    }
    await clearLocalData(userId);
    if (!removed) {
      clearLocalAuthCookies();
      // Tải lại cứng: bỏ client Auth trong bộ nhớ, kể cả lượt làm mới token đang chờ mạng (thành công sau sẽ ghi lại phiên).
      window.location.replace("/dang-nhap");
      return;
    }
    router.replace("/dang-nhap");
  }

  async function onClick() {
    // Đếm cả lượt còn trong IndexedDB của người dùng hiện tại (FR-30), kể cả khi app vừa mở.
    await hydrateOutbox(false, guardUserId);
    if (pendingNow() > 0 && navigator.onLine) {
      setPending(true);
      try {
        await flushOutbox();
      } finally {
        setPending(false);
      }
    }
    const n = pendingNow();
    if (n > 0) {
      setUnsent(n);
      return;
    }
    await signOut();
  }

  if (unsent !== null) {
    return (
      <div role="alertdialog" aria-labelledby="signout-warn" className="basis-full rounded-[22px] border-2 border-ink bg-paper p-4">
        <p id="signout-warn" className="text-base">
          Còn {unsent} lượt ôn chưa gửi. Đăng xuất bây giờ sẽ mất các lượt này.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={() => setUnsent(null)} autoFocus>
            Ở lại
          </Button>
          <Button variant="danger" onClick={() => void signOut()} disabled={pending}>
            Vẫn đăng xuất
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Button variant="secondary" onClick={() => void onClick()} loading={pending}>
      Đăng xuất
    </Button>
  );
}
