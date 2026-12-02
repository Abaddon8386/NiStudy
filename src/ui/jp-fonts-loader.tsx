"use client";

import { useEffect } from "react";

/**
 * Nạp font Nhật (Noto Sans JP, Klee One) sau khi trang đã load xong và rảnh, để CSS @font-face lớn của chúng
 * (và các lát font) không tranh băng thông với nội dung đầu trang. Trước đó chữ Nhật dùng font hệ thống
 * (biến CSS có giá trị dự phòng); sau đó font thật tải đúng các lát cần dùng (unicode-range) và hiện bằng
 * font-display: swap như trước.
 */
export function JpFontsLoader() {
  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    const load = () => {
      void import("./jp-fonts").then(({ JP_FONT_CLASSES }) => {
        if (!cancelled) document.documentElement.classList.add(...JP_FONT_CLASSES);
      });
    };
    const schedule = () => {
      // Safari chưa có requestIdleCallback: kiểu DOM coi nó luôn tồn tại nên ép về optional.
      const w: { requestIdleCallback?: typeof requestIdleCallback } = window;
      if (w.requestIdleCallback) w.requestIdleCallback(load, { timeout: 1500 });
      else timer = window.setTimeout(load, 200);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("load", schedule);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);
  return null;
}
