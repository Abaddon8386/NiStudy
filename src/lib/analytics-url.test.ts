import { describe, expect, it } from "vitest";
import { isExcludedAnalyticsPath, sanitizeAnalyticsEvent, sanitizeAnalyticsUrl } from "./analytics-url";

describe("sanitizeAnalyticsUrl", () => {
  it("bỏ query và hash khỏi URL tuyệt đối", () => {
    expect(sanitizeAnalyticsUrl("https://nihongo.example/dang-nhap?luong=abc&code=x#frag")).toBe(
      "https://nihongo.example/dang-nhap",
    );
  });
  it("bỏ query và hash khỏi URL tương đối", () => {
    expect(sanitizeAnalyticsUrl("/doc/12?token_hash=secret#a")).toBe("/doc/12");
    expect(sanitizeAnalyticsUrl("/")).toBe("/");
  });
  it("URL lỗi trả null", () => {
    expect(sanitizeAnalyticsUrl("http://")).toBeNull();
  });
});

describe("isExcludedAnalyticsPath", () => {
  it("loại /dev, /api, /auth/", () => {
    for (const p of ["/dev", "/dev/duyet", "/api/account/delete", "/api", "/auth/confirm", "/xac-nhan-email"]) {
      expect(isExcludedAnalyticsPath(p)).toBe(true);
    }
  });
  it("không loại trang thường (kể cả tên bắt đầu giống)", () => {
    for (const p of ["/", "/device", "/apique", "/authors", "/on-tap"]) {
      expect(isExcludedAnalyticsPath(p)).toBe(false);
    }
  });
});

describe("sanitizeAnalyticsEvent", () => {
  it("giữ sự kiện, thay URL đã làm sạch", () => {
    const e = { type: "pageview", url: "https://x.test/nghe/1?a=b#c" };
    expect(sanitizeAnalyticsEvent(e)).toEqual({ type: "pageview", url: "https://x.test/nghe/1" });
  });
  it("trả null cho đường dẫn bị loại và URL lỗi", () => {
    expect(sanitizeAnalyticsEvent({ url: "https://x.test/auth/confirm?code=1" })).toBeNull();
    expect(sanitizeAnalyticsEvent({ url: "https://x.test/dev/duyet" })).toBeNull();
    expect(sanitizeAnalyticsEvent({ url: "/api/x" })).toBeNull();
    expect(sanitizeAnalyticsEvent({ url: "http://" })).toBeNull();
  });
});
