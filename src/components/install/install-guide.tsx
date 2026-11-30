"use client";

import { useState, useSyncExternalStore } from "react";
import {
  getInstallState,
  getServerInstallState,
  isIos,
  isStandalone,
  promptInstall,
  subscribeInstall,
} from "./install-store";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";

const noopSubscribe = () => () => {};

/** Hình điện thoại có biểu tượng Nihongo trên màn hình chính (trang trí). */
function PhoneArt() {
  return (
    <svg aria-hidden="true" viewBox="0 0 72 112" className="h-[112px] w-[72px] shrink-0 lg:h-32 lg:w-[82px]">
      <rect x="2" y="2" width="68" height="108" rx="14" fill="#fff" />
      <rect x="8" y="14" width="56" height="88" rx="8" fill="#f3f1ec" />
      <rect x="28" y="6" width="16" height="3" rx="1.5" fill="#1f201d" opacity=".25" />
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => {
          const hero = r === 1 && c === 1;
          return (
            <rect
              key={`${r}${c}`}
              x={14 + c * 16}
              y={22 + r * 18}
              width="12"
              height="12"
              rx="4"
              fill={hero ? "#d13b2e" : "#c9c4b8"}
            />
          );
        }),
      )}
      <circle cx="36" cy="64" r="2.4" fill="#fff" />
      <rect x="14" y="88" width="44" height="8" rx="4" fill="#c9c4b8" opacity=".6" />
    </svg>
  );
}

function Steps({ items }: { items: string[] }) {
  return (
    <ol className="mt-3 flex list-none flex-col gap-3 p-0 text-base">
      {items.map((s, i) => (
        <li key={s} className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-[14px] leading-none font-bold text-paper"
          >
            {i + 1}
          </span>
          <span className="min-w-0">{s}</span>
        </li>
      ))}
    </ol>
  );
}

function Guide({ title, items }: { title: string; items: string[] }) {
  return (
    <details className="group rounded-[22px] bg-sand p-4 lg:bg-paper">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-base font-bold [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden="true" className="relative size-5 shrink-0">
          <i className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-ink" />
          <i className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-ink transition-transform duration-150 group-open:rotate-90" />
        </span>
      </summary>
      <Steps items={items} />
    </details>
  );
}

export function InstallGuide() {
  const store = useSyncExternalStore(subscribeInstall, getInstallState, getServerInstallState);
  // Giá trị phụ thuộc trình duyệt: máy chủ trả "unknown" để không lệch khi hydrate.
  const env = useSyncExternalStore(
    noopSubscribe,
    () => (isStandalone() ? "standalone" : isIos() ? "ios" : "other"),
    () => "unknown",
  );
  const [message, setMessage] = useState("");

  async function onInstall() {
    const outcome = await promptInstall();
    setMessage(
      outcome === "accepted"
        ? "Đã cài. Mở Nihongo từ màn hình chính hoặc danh sách ứng dụng."
        : outcome === "dismissed"
          ? "Bạn đã bỏ qua hộp thoại cài. Có thể thử lại bất cứ lúc nào."
          : "Trình duyệt chưa cho phép cài lúc này. Hãy xem hướng dẫn bên dưới.",
    );
  }

  const standalone = env === "standalone" || store.installed;

  return (
    <div className="mt-6 max-w-[640px]">
      <Card tone="hero" role="status" aria-live="polite" className="flex items-center gap-5 lg:p-8">
        <PhoneArt />
        <div className="min-w-0 flex-1">
        {env === "unknown" ? (
          <p className="text-base">Đang kiểm tra trình duyệt của bạn…</p>
        ) : standalone ? (
          <p className="text-base font-bold">
            {env === "standalone" ? "Bạn đang dùng Nihongo dạng ứng dụng." : "Đã cài xong Nihongo."}
          </p>
        ) : store.deferred ? (
          <>
            <p className="text-base">Cài Nihongo lên máy, mở như một ứng dụng.</p>
            <Button variant="onHero" className="mt-4" onClick={onInstall}>
              Cài ứng dụng
            </Button>
          </>
        ) : env === "ios" ? (
          <>
            <p className="text-base font-bold">Cài trên iPhone/iPad (Safari)</p>
            <Steps
              items={[
                "Mở trang này bằng Safari (các trình duyệt khác trên iOS thường không có mục cài).",
                "Bấm nút Chia sẻ (hình vuông có mũi tên hướng lên) ở thanh dưới hoặc thanh trên.",
                "Kéo xuống và chọn \"Thêm vào Màn hình chính\".",
                "Bấm \"Thêm\" ở góc trên bên phải.",
              ]}
            />
            <p className="mt-3 text-base">
              Nên cài ra màn hình chính: Safari có thể xóa dữ liệu lưu tạm của trang sau khoảng 7 ngày không mở.
            </p>
          </>
        ) : (
          <p className="text-base">
            Trình duyệt này chưa hỗ trợ cài trực tiếp (ví dụ Firefox trên máy tính). Hãy mở Nihongo bằng
            Chrome hoặc Edge để cài; trên iPhone/iPad dùng Safari.
          </p>
        )}
        {message ? <p className="mt-3 text-base">{message}</p> : null}
        </div>
      </Card>

      <h2 className="mt-8 border-t-2 border-ink pt-4 text-[20px] leading-[1.25] font-bold">Hướng dẫn theo thiết bị</h2>
      <div className="mt-4 flex flex-col gap-3">
        <Guide
          title="Chrome trên Android"
          items={[
            "Mở Nihongo bằng Chrome, đăng nhập như bình thường.",
            "Bấm nút \"Cài ứng dụng\" ở trên, hoặc mở menu ba chấm của Chrome.",
            "Chọn \"Cài đặt ứng dụng\" (hoặc \"Thêm vào màn hình chính\"), rồi bấm \"Cài đặt\".",
          ]}
        />
        <Guide
          title="Safari trên iPhone/iPad"
          items={[
            "Mở Nihongo bằng Safari (bắt buộc dùng Safari).",
            "Bấm nút Chia sẻ (hình vuông có mũi tên hướng lên).",
            "Chọn \"Thêm vào Màn hình chính\", rồi bấm \"Thêm\".",
          ]}
        />
        <Guide
          title="Chrome hoặc Edge trên máy tính"
          items={[
            "Mở Nihongo bằng Chrome hoặc Edge.",
            "Bấm nút \"Cài ứng dụng\" ở trên, hoặc biểu tượng cài ở cuối thanh địa chỉ.",
            "Xác nhận \"Cài đặt\". Nihongo mở trong cửa sổ riêng.",
          ]}
        />
      </div>
      <p className="mt-6 text-[14px] leading-[1.4] text-ink-2">
        Ứng dụng đã cài vẫn cần đăng nhập, và chỉ ôn offline được phần thẻ đã tải về.
      </p>
    </div>
  );
}
