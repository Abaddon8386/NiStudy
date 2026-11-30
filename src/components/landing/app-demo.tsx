"use client";

import { useEffect, useRef, useState } from "react";
import { Reveal } from "@/ui/motion/Reveal";

/**
 * "Nhìn thử app": ba mảnh giao diện dựng bằng HTML, mỗi mảnh một tương tác nhỏ.
 * - Kanji: thẻ lật 学 -> HỌC (nút; hover chỉ xem trước trên thiết bị có chuột).
 * - Hội thoại: khi vào khung, bong bóng hiện lần lượt rồi câu đúng sáng lên (CSS theo `.is-in`).
 * - Nói: sóng âm nhấp nhô khi vào khung; bấm micro chỉ là mô phỏng, KHÔNG xin quyền micro.
 * Không JS: mọi thứ hiện sẵn ở trạng thái cuối.
 */
export function AppDemo() {
  const [flipped, setFlipped] = useState(false);
  const [rec, setRec] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const toggleRec = () => {
    window.clearTimeout(timer.current);
    if (rec) {
      setRec(false);
      return;
    }
    setRec(true);
    timer.current = window.setTimeout(() => setRec(false), 4000);
  };

  return (
    <ul className="app-grid">
      <Reveal as="li" className="app-item">
        <div className="card card-kanji">
          <span className="card-chip">Kanji</span>
          <button
            type="button"
            className="kflip press"
            data-flipped={flipped ? "" : undefined}
            aria-pressed={flipped}
            onClick={() => setFlipped((f) => !f)}
          >
            <span className="kface kface-front">
              <span lang="ja" className="font-kanji kface-kanji">
                学
              </span>
              <span className="kface-hint">Bấm để lật</span>
            </span>
            <span className="kface kface-back">
              <span className="kface-hv">HỌC</span>
              <span className="kface-mean">nghĩa: học</span>
              <span lang="ja" className="font-jp kface-on">
                ガク · まな.ぶ
              </span>
            </span>
          </button>
        </div>
      </Reveal>

      <Reveal as="li" index={1} className="app-item">
        <div className="card card-chat">
          <span className="card-chip">Hội thoại</span>
          <div className="chat" aria-hidden="true">
            <p lang="ja" className="font-jp bub bub-them">
              いらっしゃいませ！
            </p>
            <p lang="ja" className="font-jp bub bub-opt bub-right">
              <span className="bub-tick">✓</span>
              ラーメンを ください
            </p>
            <p lang="ja" className="font-jp bub bub-opt bub-wrong">
              さようなら
            </p>
          </div>
        </div>
      </Reveal>

      <Reveal as="li" index={2} className="app-item">
        <div className="card card-rec">
          <span className="card-chip">Nói</span>
          <p lang="ja" className="font-jp rec-say">
            ありがとう
          </p>
          <span className="rec-bars" data-rec={rec ? "" : undefined} aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
          <button type="button" className="rec-btn press" aria-pressed={rec} onClick={toggleRec}>
            <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="3" width="6" height="12" rx="3" fill="currentColor" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
            <span>{rec ? "Đang nghe bạn nói..." : "Bấm để thử nói"}</span>
          </button>
        </div>
      </Reveal>
    </ul>
  );
}
