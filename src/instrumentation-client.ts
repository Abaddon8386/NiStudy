// Báo lỗi phía trình duyệt (Sentry), chỉ khi có NEXT_PUBLIC_SENTRY_DSN (nhúng lúc build).
// Không DSN: nhánh dưới không chạy, SDK không bao giờ được tải (chunk vẫn có trong bản build nhưng không ai yêu cầu).
// Có DSN: SDK nạp động SAU sự kiện load, lúc trình duyệt rảnh, nên không nằm trong JS đầu trang.
// Đánh đổi chấp nhận: lỗi xảy ra trước khi SDK nạp xong sẽ không được bắt.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  const start = () => {
    import("@/lib/observability/client-init")
      .then((m) => m.initSentryClient(dsn))
      .catch(() => {
        /* không tải được SDK (chặn mạng, offline): bỏ qua, không ảnh hưởng ứng dụng */
      });
  };
  const whenIdle = () => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(start, { timeout: 5000 });
    else setTimeout(start, 2000);
  };
  if (document.readyState === "complete") whenIdle();
  else window.addEventListener("load", whenIdle, { once: true });
}
