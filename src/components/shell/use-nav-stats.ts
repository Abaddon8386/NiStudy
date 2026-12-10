"use client";

import { useEffect, useRef, useState } from "react";
import { loadDashboard } from "@/lib/learning/dashboard";
import { navStatsFrom, type NavStats } from "@/lib/domain/nav-stats";

/** Quay lại tab trong vòng 20 giây kể từ lần tải trước thì không gọi lại. */
const MIN_GAP_MS = 20_000;

/**
 * Số liệu cho thanh điều hướng, lấy từ `get_dashboard` (không RPC mới). Tải một lần khi shell mount, khi tab hiện lại,
 * và khi rời chế độ tập trung (xong phiên ôn/trắc nghiệm) để huy hiệu không cũ. Lỗi/offline/chưa đăng nhập: trả null (ẩn số).
 * Không chặn render, không đổi trang thì không gọi lại.
 */
export function useNavStats(inFocus: boolean): NavStats | null {
  const [stats, setStats] = useState<NavStats | null>(null);
  const seq = useRef(0);
  const lastAt = useRef(0);

  useEffect(() => {
    function refresh(force: boolean) {
      const now = Date.now();
      if (!force && now - lastAt.current < MIN_GAP_MS) return;
      lastAt.current = now;
      const id = ++seq.current;
      void loadDashboard().then((r) => {
        if (id !== seq.current) return;
        setStats(r.ok ? navStatsFrom(r.data) : null);
      });
    }
    refresh(true);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh(false);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Rời chế độ tập trung (đã làm xong phiên): tải lại một lần.
  const wasFocus = useRef(inFocus);
  useEffect(() => {
    if (wasFocus.current && !inFocus) {
      const id = ++seq.current;
      lastAt.current = Date.now();
      void loadDashboard().then((r) => {
        if (id !== seq.current) return;
        setStats(r.ok ? navStatsFrom(r.data) : null);
      });
    }
    wasFocus.current = inFocus;
  }, [inFocus]);

  return stats;
}
