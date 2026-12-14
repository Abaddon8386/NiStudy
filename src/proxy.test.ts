import { describe, expect, it } from "vitest";
import { config } from "./proxy";

// Matcher của Next là regex chuẩn dạng `/(...)`; kiểm đường nào chạy proxy (làm mới phiên).
const re = new RegExp(`^${config.matcher[0]}$`);

describe("proxy matcher", () => {
  it("bỏ qua clip/ảnh/video tĩnh", () => {
    for (const p of ["/audio/vv/a/nghe-n5-konbini/0.mp3", "/audio/vv/manifest.json", "/media/x/clip.mp4", "/a.woff2", "/logo.svg"]) {
      expect(re.test(p), p).toBe(false);
    }
  });
  it("vẫn chạy cho trang và API", () => {
    for (const p of ["/", "/on-tap", "/doc/abc", "/api/account/delete", "/auth/confirm"]) {
      expect(re.test(p), p).toBe(true);
    }
  });
});
