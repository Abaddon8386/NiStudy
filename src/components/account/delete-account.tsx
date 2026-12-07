"use client";

import { useEffect, useRef, useState } from "react";
import {
  deleteErrorMessage,
  DELETE_CONFIRM_WORD,
  isDeleteConfirmText,
  isRecentSignIn,
  userHasPassword,
} from "@/lib/account/validate";
import { usePendingCount } from "@/lib/learning/outbox";
import { clearLocalData } from "@/lib/offline/clear-local-data";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { Notice } from "@/ui/Notice";
import { Panel } from "@/ui/Panel";
import { PasswordField } from "@/ui/PasswordField";
import { SectionTitle } from "@/ui/SectionTitle";
import { TextField } from "@/ui/TextField";

const FOCUSABLE = "button:not([disabled]), input:not([disabled]), a[href]";

/** <dialog> modal vẫn cho Tab thoát ra giao diện trình duyệt: giữ vòng Tab trong hộp. */
function trapTab(e: React.KeyboardEvent<HTMLElement>) {
  if (e.key !== "Tab") return;
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE));
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (e.shiftKey && (active === first || !e.currentTarget.contains(active))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (active === last || !e.currentTarget.contains(active))) {
    e.preventDefault();
    first.focus();
  }
}

/** Vùng nguy hiểm + hộp xác nhận xóa tài khoản (S-13, FR-05, US-15). */
export function DeleteAccount() {
  // Component chỉ render sau khi Cài đặt đã tải xong (phía client), nên đọc query ở đây an toàn.
  const [fromReauth] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("xoa-tai-khoan") === "1",
  );
  const [googleFailed] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("loi") === "google",
  );
  const [open, setOpen] = useState(fromReauth);
  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  // Chỉ để HIỂN THỊ đúng ô nhập; máy chủ mới là nơi quyết định (decideDeletion).
  const [oauthOnly, setOauthOnly] = useState(false);
  const [needReauth, setNeedReauth] = useState(false);
  const [reauthPending, setReauthPending] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const unsent = usePendingCount();
  const ready = (oauthOnly ? isDeleteConfirmText(confirmText) : password !== "") && !pending && !needReauth;
  const fieldId = oauthOnly ? "del-confirm" : "del-password";

  useEffect(() => {
    let alive = true;
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        const u = data.user;
        if (!alive || !u) return;
        const only = !!u.identities && !userHasPassword(u);
        setOauthOnly(only);
        if (only && !isRecentSignIn(u.last_sign_in_at, Date.now())) setNeedReauth(true);
      })
      .catch(() => {
        /* không biết loại tài khoản: giữ ô mật khẩu, máy chủ vẫn quyết định */
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if ((fromReauth || googleFailed) && sectionRef.current) sectionRef.current.scrollIntoView({ block: "center" });
  }, [fromReauth, googleFailed]);

  useEffect(() => {
    // Effect của Dialog (showModal) chạy trước effect này: chuyển focus vào ô nhập.
    if (open) document.getElementById(fieldId)?.focus();
  }, [open, fieldId]);

  async function reauth() {
    setReauthPending(true);
    setError("");
    try {
      const { error: err } = await createClient().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${location.origin}/auth/confirm?luong=google-xoa` },
      });
      if (err) {
        setError(deleteErrorMessage(undefined));
        setReauthPending(false);
      }
    } catch {
      setError(deleteErrorMessage(undefined));
      setReauthPending(false);
    }
  }

  function close() {
    if (pending) return;
    setOpen(false);
    setPassword("");
    setConfirmText("");
    setError("");
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending || !ready) return;
    setError("");
    if (!navigator.onLine) {
      setError("Cần kết nối mạng để xóa tài khoản. Hãy kết nối rồi thử lại.");
      return;
    }
    setPending(true);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(oauthOnly ? { confirm: confirmText.trim() } : { password }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        if (data?.error === "can-dang-nhap-lai") setNeedReauth(true);
        setError(deleteErrorMessage(data?.error));
        setPending(false);
        return;
      }
    } catch {
      setError(deleteErrorMessage(undefined));
      setPending(false);
      return;
    }
    let userId: string | null = null;
    try {
      userId = (await createClient().auth.getSession()).data.session?.user.id ?? null;
    } catch {
      /* chưa rõ người dùng: clearLocalData chỉ dọn bộ nhớ */
    }
    await clearLocalData(userId);
    try {
      await createClient().auth.signOut({ scope: "local" });
    } catch {
      /* phiên đã bị thu hồi phía máy chủ */
    }
    // Điều hướng cứng: xóa luôn trạng thái trong bộ nhớ của trang.
    window.location.replace("/dang-nhap?da-xoa=1");
  }

  return (
    <section ref={sectionRef} aria-labelledby="danger-h" className="flex flex-col gap-4">
      <SectionTitle id="danger-h">Vùng nguy hiểm</SectionTitle>
      {googleFailed && <Notice tone="error">Chưa đăng nhập lại được bằng Google. Hãy thử lại.</Notice>}
      <Panel>
        <p className="text-base">
          Xóa tài khoản sẽ xóa email, trạng thái thẻ, log ôn, cài đặt, XP và chuỗi ngày học. Không thể hoàn tác.
        </p>
        <Button variant="danger" className="mt-4" onClick={() => setOpen(true)}>
          Xóa tài khoản
        </Button>
      </Panel>

      <Dialog open={open} onClose={close} title="Xóa tài khoản?">
        {open && (
          <form method="post" onSubmit={(e) => void onSubmit(e)} onKeyDown={trapTab} noValidate>
            <div className="text-base">
              <p>Email, lịch ôn, log ôn, cài đặt, XP và chuỗi ngày học sẽ bị xóa vĩnh viễn. Không thể hoàn tác.</p>
              {unsent > 0 && <p className="mt-3 font-bold">Còn {unsent} lượt ôn chưa gửi, các lượt này cũng sẽ mất.</p>}
              <p className="mt-3 text-[14px] leading-[1.4] text-ink-2">
                Bản sao lưu của nhà cung cấp còn giữ dữ liệu đến khi hết hạn theo chu kỳ của họ.
              </p>
            </div>
            {oauthOnly ? (
              <>
                {needReauth && (
                  <div className="mt-5 flex flex-col items-start gap-3">
                    <Notice tone="error">{deleteErrorMessage("can-dang-nhap-lai")}</Notice>
                    <Button variant="secondary" onClick={() => void reauth()} loading={reauthPending}>
                      Đăng nhập lại bằng Google
                    </Button>
                  </div>
                )}
                <TextField
                  id="del-confirm"
                  label={`Gõ ${DELETE_CONFIRM_WORD} để xác nhận`}
                  className="mt-5"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  value={confirmText}
                  onChange={setConfirmText}
                  error={!needReauth ? error || undefined : undefined}
                  maxLength={20}
                />
              </>
            ) : (
              <PasswordField
                id="del-password"
                label="Nhập lại mật khẩu"
                className="mt-5"
                autoComplete="current-password"
                value={password}
                onChange={setPassword}
                error={error || undefined}
                maxLength={200}
              />
            )}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button variant="secondary" onClick={close} disabled={pending}>
                Hủy
              </Button>
              <Button
                type="submit"
                variant="danger"
                loading={pending}
                aria-disabled={!ready && !pending ? true : undefined}
                aria-describedby={!ready && !pending && !needReauth ? "del-hint" : undefined}
                className={ready || pending ? "border-bad! bg-bad! text-white! hover:bg-bad/90!" : ""}
              >
                Xóa vĩnh viễn
              </Button>
            </div>
            {!ready && !pending && !needReauth && (
              <p id="del-hint" className="mt-3 text-[14px] leading-[1.4] text-ink-2">
                {oauthOnly ? `Gõ ${DELETE_CONFIRM_WORD} để mở nút xóa.` : "Nhập mật khẩu để mở nút xóa."}
              </p>
            )}
          </form>
        )}
      </Dialog>
    </section>
  );
}
