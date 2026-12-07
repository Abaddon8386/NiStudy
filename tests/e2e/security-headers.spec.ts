import { expect, test } from "@playwright/test";

const EXPECTED: Record<string, string> = {
  "x-frame-options": "DENY",
  "content-security-policy": "frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), geolocation=(), microphone=(self)",
};

for (const path of ["/", "/gioi-thieu", "/dang-nhap"]) {
  test(`header bảo mật có trên ${path}`, async ({ request }) => {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status()).toBeLessThan(400);
    for (const [k, v] of Object.entries(EXPECTED)) expect(res.headers()[k], k).toBe(v);
  });
}

test("header bảo mật có trên service worker và video, không phá phục vụ", async ({ request }) => {
  const sw = await request.get("/serwist/sw.js");
  expect(sw.ok()).toBe(true);
  expect(sw.headers()["content-type"]).toMatch(/javascript/);
  expect(sw.headers()["x-content-type-options"]).toBe("nosniff");
  const video = await request.get("/media/chochin-dem.mp4", { headers: { range: "bytes=0-99" } });
  expect([200, 206]).toContain(video.status());
  expect(video.headers()["content-type"]).toMatch(/video\/mp4/);
});
