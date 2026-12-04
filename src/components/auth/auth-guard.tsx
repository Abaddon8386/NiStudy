"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearOutbox, hydrateOutbox } from "@/lib/learning/outbox";
import { clearOnboardedMark, hasOnboardedMark, setOnboardedMark } from "@/lib/profile/onboarded-mark";
import { createClient } from "@/lib/supabase/client";

/**
 * Chặn trang cần đăng nhập ở phía trình duyệt. Không chuyển hướng ở proxy vì vỏ ứng dụng được
 * service worker precache không có cookie. getSession() đọc phiên cục bộ nên chạy được khi offline.
 * Chưa kiểm xong thì không render nội dung (không lộ dữ liệu cá nhân).
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // Tách khỏi `cancelled`: phiên hết hạn cũng phát SIGNED_OUT khi getSession đang chạy, nhánh "không phiên" vẫn phải điều hướng.
    let signedOut = false;
    // Người dùng mà effect này đang theo dõi (gán sau getSession), để xóa dấu của họ khi đăng xuất.
    let uid: string | null = null;
    const supabase = createClient();

    async function check() {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (!data.session) {
        // Khách mới vào trang chính thì xem trang giới thiệu; các trang app khác về đăng nhập.
        router.replace(pathname === "/" ? "/gioi-thieu" : "/dang-nhap");
        return;
      }
      const userId = data.session.user.id;
      uid = userId;
      // Nạp lại lượt ôn chưa gửi của người dùng này từ IndexedDB và gửi (FR-27).
      void hydrateOutbox();
      // Dấu chỉ là gợi ý hiển thị: có dấu của đúng người này thì hiện nội dung ngay, máy chủ kiểm ở nền.
      if (hasOnboardedMark(userId)) setReady(true);
      if (navigator.onLine && pathname !== "/khoi-dau") {
        try {
          const { data: profile, error } = await supabase
            .from("profiles")
            .select("onboarded_at")
            // RLS đã giới hạn theo token lúc gửi; thêm điều kiện để phản hồi luôn thuộc userId của guard
            // (tab khác có thể vừa đổi tài khoản).
            .eq("user_id", userId)
            .maybeSingle();
          // Effect đã hủy (đổi trang/unmount) hoặc đã đăng xuất: không chuyển trang, không ghi/xóa dấu.
          if (cancelled || signedOut) return;
          if (!error && profile) {
            if (profile.onboarded_at === null) {
              clearOnboardedMark(userId);
              router.replace("/khoi-dau");
              return;
            }
            setOnboardedMark(userId);
          }
        } catch {
          /* lỗi mạng: vẫn hiện nội dung (offline) */
        }
      }
      if (!cancelled && !signedOut) setReady(true);
    }
    check().catch(() => {
      if (!cancelled) router.replace("/dang-nhap");
    });

    function handleSignedOut() {
      if (signedOut) return;
      // Hủy request profiles đang bay để không ghi lại dấu; delete-account xóa dấu TRƯỚC signOut nên xóa lại ở đây.
      signedOut = true;
      if (uid) clearOnboardedMark(uid);
      clearOutbox();
      router.replace("/dang-nhap");
    }

    // Tab khác đăng nhập tài khoản khác (cookie phiên dùng chung): dữ liệu đang hiện thuộc người cũ nên
    // mọi thao tác ghi sẽ đi bằng token người mới. Tải lại cứng để xóa sạch state và singleton.
    // Không xóa dấu của người cũ (gắn userId, vô hại); kho bền IndexedDB của họ giữ để gửi tiếp khi họ quay lại.
    function handleAccountChanged() {
      if (signedOut) return;
      signedOut = true;
      clearOutbox();
      window.location.replace("/");
    }

    const isOtherUser = (id: string | undefined) => uid !== null && id !== undefined && id !== uid;

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") handleSignedOut();
      else if (isOtherUser(session?.user.id)) handleAccountChanged();
    });

    // Dự phòng khi trình duyệt không phát sự kiện giữa các tab: kiểm lại phiên khi tab hiện/lấy focus.
    async function recheckSession() {
      if (cancelled || signedOut || uid === null || document.visibilityState === "hidden") return;
      try {
        const { data, error } = await supabase.auth.getSession();
        if (cancelled || signedOut) return;
        // Không có phiên VÀ không lỗi mới là đã đăng xuất. Mất mạng lúc token hết hạn thì getSession trả lỗi
        // làm mới phiên: giữ nguyên màn (FR-28), không đẩy về đăng nhập mỗi lần quay lại tab.
        if (!data.session) {
          if (!error) handleSignedOut();
        } else if (isOtherUser(data.session.user.id)) {
          handleAccountChanged();
        }
      } catch {
        /* lỗi đọc phiên cục bộ: giữ nguyên */
      }
    }
    document.addEventListener("visibilitychange", recheckSession);
    window.addEventListener("focus", recheckSession);
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", recheckSession);
      window.removeEventListener("focus", recheckSession);
    };
  }, [pathname, router]);

  if (!ready) return <div aria-busy="true" className="min-h-dvh" />;
  return <>{children}</>;
}
