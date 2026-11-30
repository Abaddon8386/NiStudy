"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useLanding } from "./landing-shell";

/**
 * Nền toàn cảnh. Luôn có ảnh (tĩnh, Ken Burns chậm khi được phép). Cảnh video: clip chỉ được gắn khi cảnh đủ gần
 * (`data-near` do LandingShell đặt; cảnh đầu gần ngay nên tải ngay), phát khi đang thấy (`data-on`), dừng khi
 * bị phủ, ẩn tab hoặc người dùng bấm nút tạm dừng 44px ở góc dưới phải của cảnh (WCAG 2.2.2).
 * Reduced-motion/máy yếu: chỉ ảnh poster, không nút.
 */
export function SceneMedia({
  src,
  clip,
  priority = false,
  position,
}: {
  /** Ảnh hiển thị (poster cho cảnh video). */
  src: string;
  /** Đường dẫn clip không phần mở rộng, vd "/media/chochin-dem"; `webm` bật nguồn WebM trước MP4. */
  clip?: { base: string; webm: boolean };
  priority?: boolean;
  position?: string;
}) {
  const { allowed } = useLanding();
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [on, setOn] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [userPaused, setUserPaused] = useState(false);

  useEffect(() => {
    const scene = box.current?.closest<HTMLElement>(".sc");
    if (!scene || !allowed || !clip) return;
    const sync = () => {
      setNear(scene.hasAttribute("data-near"));
      setOn(scene.hasAttribute("data-on"));
    };
    const mo = new MutationObserver(sync);
    mo.observe(scene, { attributes: true, attributeFilter: ["data-near", "data-on"] });
    sync();
    return () => mo.disconnect();
  }, [allowed, clip]);

  const showVideo = allowed && !!clip && near;
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const sync = () => {
      if (on && !userPaused && document.visibilityState === "visible") v.play().catch(() => {});
      else v.pause();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      v.pause();
    };
  }, [showVideo, on, userPaused]);

  return (
    <>
      <div ref={box} className="sc-media" aria-hidden="true">
        <Image
          src={src}
          alt=""
          fill
          sizes="100vw"
          priority={priority}
          className="sc-img"
          data-kb={clip ? undefined : ""}
          style={position ? { objectPosition: position } : undefined}
        />
        {showVideo && clip ? (
          <video
            ref={video}
            className="sc-video"
            data-playing={playing ? "" : undefined}
            muted
            loop
            playsInline
            preload="auto"
            tabIndex={-1}
            onPlaying={() => setPlaying(true)}
          >
            {clip.webm ? <source src={`${clip.base}.webm`} type="video/webm" /> : null}
            <source src={`${clip.base}.mp4`} type="video/mp4" />
          </video>
        ) : null}
      </div>
      {showVideo ? (
        <button
          type="button"
          className="sc-vp press"
          aria-label={userPaused ? "Phát video" : "Tạm dừng video"}
          onClick={() => setUserPaused((p) => !p)}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="currentColor">
            {userPaused ? <path d="M8 5.5v13l11-6.5z" /> : <path d="M7 5h4v14H7zM13 5h4v14h-4z" />}
          </svg>
        </button>
      ) : null}
    </>
  );
}
