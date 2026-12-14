import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

// Clip VOICEVOX: cache dài ở trình duyệt/CDN, không đi qua proxy (proxy làm mới phiên bằng cookie).
const root = join(process.cwd(), "public", "audio", "vv", "a");
const itemId = readdirSync(root)[0];
const clip = `/audio/vv/a/${itemId}/${readdirSync(join(root, itemId))[0]}`;

test("clip mp3 có Cache-Control dài và không bị proxy đụng tới", async ({ request }) => {
  const res = await request.get(clip, {
    // Cookie phiên hết hạn: nếu proxy chạy sẽ cố làm mới và có thể đặt Set-Cookie.
    headers: { cookie: "sb-test-auth-token=expired" },
  });
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("audio/mpeg");
  expect(res.headers()["cache-control"]).toBe("public, max-age=604800, stale-while-revalidate=86400");
  expect(res.headers()["set-cookie"]).toBeUndefined();
  // Header bảo mật chung vẫn còn.
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
});

test("manifest âm thanh không dính cache dài (luôn kiểm lại chữ ký văn bản)", async ({ request }) => {
  const res = await request.get("/audio/vv/manifest.json");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"] ?? "").not.toContain("max-age=604800");
});
