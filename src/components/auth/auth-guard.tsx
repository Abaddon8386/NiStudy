"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { clearOutbox, hydrateOutbox } from "@/lib/learning/outbox";
import { clearOnboardedMark, hasOnboardedMark, setOnboardedMark } from "@/lib/profile/onboarded-mark";
import { createClient } from "@/lib/supabase/client";
import { CurrentUserContext } from "./current-user";
import { isNetworkSessionError, soleOnboardedUser } from "./offline-user";
import { Loader } from "@/ui/Loader";

/** Offline mà getSession chưa trả sau chừng này (auth-js đang thử làm mới token hết hạn, tới ~25s) thì vào chế độ offline. */
const OFFLINE_WAIT_MS = 1000;

/** Người dùng duy nhất có dấu Khởi đầu trên máy (xem offline-user.ts); null nếu không chắc. */
function knownOfflineUser(): string | null {
  try {
    return soleOnboardedUser(localStorage);
  } catch {
    return null;
  }
}

/**
 * Chặn trang cần đăng nhập ở phía trình duyệt. Không chuyển hướng ở proxy vì vỏ ứng dụng được
 * service worker precache không có cookie. getSession() đọc phiên cục bộ nên chạy được khi offline.
 * Chưa kiểm xong thì không render nội dung (không lộ dữ liệu cá nhân).
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  // Đường dẫn hiện tại cho các hàm trong effect mà không đăng ký lại listener/getSession mỗi lần đổi trang.
  const pathnameRef = useRef(pathname);
  // Xử lý đổi trang của effect đang chạy (null khi chưa mount hoặc đã dọn).
  const onPathChangeRef = useRef<(() => void) | null>(null);

  // Khai báo TRƯỚC các effect khác: effect chạy theo thứ tự khai báo nên ref luôn mới khi chúng đọc.
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  // Phiên và listener chỉ đăng ký MỘT lần cho cả đời guard (layout nhóm app không unmount khi đổi trang).
  useEffect(() => {
    let cancelled = false;
    // Tách khỏi `cancelled`: phiên hết hạn cũng phát SIGNED_OUT khi getSession đang chạy, nhánh "không phiên" vẫn phải điều hướng.
    let signedOut = false;
    // Người dùng mà effect này đang theo dõi (gán sau getSession), để xóa dấu của họ khi đăng xuất.
    let uid: string | null = null;
    // Chế độ offline: không làm mới được phiên vì mất mạng, dùng người dùng đã biết trên máy (CODE-01, FR-27/28).
    // Không gọi máy chủ; khi có mạng lại recheckSession kiểm phiên thật.
    let offlineMode = false;
    const supabase = createClient();

    // Mỗi người dùng chỉ kiểm hồ sơ một lần thành công; offline/lỗi thì thử lại ở lần điều hướng sau.
    let profileChecked = false;
    let verifying = false;

    /** true khi đã chuyển sang /khoi-dau (không hiện nội dung trang hiện tại). */
    async function verifyProfile(): Promise<boolean> {
      const userId = uid;
      if (!userId || offlineMode || profileChecked || verifying || pathnameRef.current === "/khoi-dau") return false;
      if (!navigator.onLine) return false;
      verifying = true;
      try {
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("onboarded_at")
          // RLS đã giới hạn theo token lúc gửi; thêm điều kiện để phản hồi luôn thuộc userId của guard
          // (tab khác có thể vừa đổi tài khoản).
          .eq("user_id", userId)
          .maybeSingle();
        // Đã hủy (unmount) hoặc đã đăng xuất/đổi người: không chuyển trang, không ghi/xóa dấu.
        if (cancelled || signedOut || uid !== userId) return false;
        if (!error && profile) {
          if (profile.onboarded_at === null) {
            clearOnboardedMark(userId);
            router.replace("/khoi-dau");
            return true;
          }
          profileChecked = true;
          setOnboardedMark(userId);
        }
      } catch {
        /* lỗi mạng: vẫn hiện nội dung (offline) */
      } finally {
        verifying = false;
      }
      return false;
    }
    onPathChangeRef.current = () => {
      if (!uid || cancelled || signedOut) return;
      // Vừa bị chuyển sang /khoi-dau: hiện trang này (nội dung trang cũ đã không được hiện).
      if (pathnameRef.current === "/khoi-dau") setReady(true);
      else void verifyProfile();
    };

    function enterOffline(userId: string) {
      uid = userId;
      offlineMode = true;
      setUserId(userId);
      setReady(true);
    }

    // Có phiên thật của đúng người: thoát chế độ offline, nạp và gửi lượt chờ, kiểm hồ sơ như bình thường.
    function leaveOffline() {
      if (!offlineMode || cancelled || signedOut) return;
      offlineMode = false;
      void hydrateOutbox(true);
      void verifyProfile();
    }

    async function check() {
      const sessionP = supabase.auth.getSession();
      if (!navigator.onLine) {
        const offlineUser = knownOfflineUser();
        if (offlineUser) {
          let timer: ReturnType<typeof setTimeout> | undefined;
          const early = await Promise.race([
            sessionP,
            new Promise<null>((r) => {
              timer = setTimeout(() => r(null), OFFLINE_WAIT_MS);
            }),
          ]);
          clearTimeout(timer);
          if (cancelled) return;
          if (early === null) {
            // getSession còn chờ nghĩa là auth-js đang làm mới một phiên CÓ trong kho (token hết hạn): không chờ. Kết quả về muộn thì kiểm lại như khi có mạng.
            enterOffline(offlineUser);
            void sessionP.then(() => recheckSession()).catch(() => {});
            return;
          }
        }
      }
      const { data, error } = await sessionP;
      if (cancelled) return;
      if (!data.session) {
        // Có phiên trong kho nhưng không tới được máy chủ Auth (lỗi mạng, không phải bị từ chối) và máy chỉ có
        // một người dùng: tiếp tục offline. `error === null` là máy không có phiên, kể cả khi offline.
        const sole = knownOfflineUser();
        if (sole && isNetworkSessionError(error)) {
          enterOffline(sole);
          return;
        }
        // Không có phiên: dấu Khởi đầu còn sót (đăng xuất offline, phiên bị thu hồi khi app đóng, cookie hết hạn)
        // không được mở đường offline cho người sau.
        if (sole) clearOnboardedMark(sole);
        // Khách mới vào trang chính thì xem trang giới thiệu; các trang app khác về đăng nhập, online hay offline.
        // Cả /gioi-thieu và /dang-nhap đều được precache: nếu không, offline service worker trả vỏ "/" tại URL đó,
        // guard lại chuyển sang chính nó và tải lại lặp mãi.
        router.replace(pathnameRef.current === "/" ? "/gioi-thieu" : "/dang-nhap");
        return;
      }
      const userId = data.session.user.id;
      uid = userId;
      setUserId(userId);
      // Nạp lại lượt ôn chưa gửi của người dùng này từ IndexedDB và gửi (FR-27).
      void hydrateOutbox();
      // Dấu chỉ là gợi ý hiển thị: có dấu của đúng người này thì hiện nội dung ngay, máy chủ kiểm ở nền.
      if (hasOnboardedMark(userId)) setReady(true);
      if (await verifyProfile()) return;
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
      // Ngoài callback (setTimeout): gọi Supabase ngay trong onAuthStateChange có thể chờ khóa Auth của chính nó.
      else if (offlineMode && session && session.user.id === uid) setTimeout(leaveOffline, 0);
    });

    // Dự phòng khi trình duyệt không phát sự kiện giữa các tab: kiểm lại phiên khi tab hiện/lấy focus.
    async function recheckSession() {
      if (cancelled || signedOut || uid === null || document.visibilityState === "hidden") return;
      try {
        const { data, error } = await supabase.auth.getSession();
        if (cancelled || signedOut) return;
        // Không có phiên VÀ không lỗi mới là đã đăng xuất. Mất mạng lúc token hết hạn thì getSession trả lỗi
        // làm mới phiên: giữ nguyên màn (FR-28), không đẩy về đăng nhập mỗi lần quay lại tab.
        // Chế độ offline: chỉ lỗi mạng mới giữ; lỗi khác (refresh token bị từ chối) là phiên đã chết.
        if (!data.session) {
          if (offlineMode ? !isNetworkSessionError(error) : !error) handleSignedOut();
        } else if (isOtherUser(data.session.user.id)) {
          handleAccountChanged();
        } else {
          leaveOffline();
        }
      } catch {
        /* lỗi đọc phiên cục bộ: giữ nguyên */
      }
    }
    document.addEventListener("visibilitychange", recheckSession);
    window.addEventListener("focus", recheckSession);
    window.addEventListener("online", recheckSession);
    return () => {
      cancelled = true;
      onPathChangeRef.current = null;
      sub.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", recheckSession);
      window.removeEventListener("focus", recheckSession);
      window.removeEventListener("online", recheckSession);
    };
  }, [router]);

  // Đổi trang: chỉ thử lại kiểm hồ sơ nếu chưa kiểm được (đang ở /khoi-dau lúc vào, hoặc offline). Không getSession/IndexedDB lại.
  useEffect(() => {
    onPathChangeRef.current?.();
  }, [pathname]);

  if (!ready) return <div aria-busy="true">
        <Loader variant="page" />
      </div>;
  return <CurrentUserContext.Provider value={userId}>{children}</CurrentUserContext.Provider>;
}
