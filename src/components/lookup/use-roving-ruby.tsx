"use client";

import { useEffect, useId, useRef, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

const HIT = ".ruby-hit";

/**
 * Roving tabindex cho cả vùng văn bản có nhiều cụm furigana bấm được (`.ruby-hit`):
 * chỉ một cụm có tabindex=0 (Tab vào/ra vùng chỉ tốn một lần), mũi tên/Home/End chuyển giữa các cụm.
 * Dùng: gắn `ref` + `props` vào phần tử bao, đặt `hint` bên trong nó.
 */
export function useRovingRuby() {
  const ref = useRef<HTMLElement | null>(null);
  const active = useRef<HTMLElement | null>(null);
  const descId = useId();

  const items = () => Array.from(ref.current?.querySelectorAll<HTMLElement>(HIT) ?? []);

  // Giữ bất biến "đúng một tabindex=0": cụm đang active nếu còn trong DOM, nếu không thì cụm đầu.
  const sync = () => {
    const list = items();
    const cur = active.current && list.includes(active.current) ? active.current : (list[0] ?? null);
    active.current = cur;
    for (const el of list) {
      const want = el === cur ? "0" : "-1";
      if (el.getAttribute("tabindex") !== want) el.setAttribute("tabindex", want);
    }
  };

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    sync();
    // Ruby render lại (bật/tắt furigana, hiện lời thoại) tạo phần tử mới với tabindex=-1.
    const mo = new MutationObserver(sync);
    mo.observe(root, { childList: true, subtree: true });
    return () => mo.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hitOf = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>(HIT) : null);
  const mark = (el: HTMLElement | null) => {
    if (!el || !ref.current?.contains(el)) return;
    active.current = el;
    sync();
  };

  const props = {
    "aria-describedby": descId,
    onFocus: (e: FocusEvent) => mark(hitOf(e.target)),
    onClickCapture: (e: MouseEvent) => mark(hitOf(e.target)),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      const cur = hitOf(e.target);
      if (!cur) return;
      const list = items();
      const i = list.indexOf(cur);
      if (i < 0) return;
      let to: number;
      switch (e.key) {
        case "ArrowRight":
        case "ArrowDown":
          to = Math.min(i + 1, list.length - 1);
          break;
        case "ArrowLeft":
        case "ArrowUp":
          to = Math.max(i - 1, 0);
          break;
        case "Home":
          to = 0;
          break;
        case "End":
          to = list.length - 1;
          break;
        default:
          return;
      }
      e.preventDefault();
      mark(list[to]);
      list[to].focus();
    },
  };

  const hint: ReactNode = (
    <span id={descId} className="sr-only">
      Dùng phím mũi tên để chuyển giữa các từ, Enter để tra.
    </span>
  );

  return { ref, props, hint };
}
