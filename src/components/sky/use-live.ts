"use client";

import { useEffect, useRef, useState } from "react";

/**
 * `live` = phần tử đang trong khung nhìn VÀ tab đang hiện. Dùng để chỉ chạy chuyển động nền khi cần
 * (CSS đọc `data-live`). Không có IntersectionObserver thì coi như trong khung nhìn.
 */
export function useLive<T extends Element>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const on = () => setVisible(document.visibilityState === "visible");
    on();
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);

  return [ref, inView && visible] as const;
}
