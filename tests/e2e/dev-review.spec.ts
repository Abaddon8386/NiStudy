import { expect, test } from "@playwright/test";

test.describe("trang duyệt nội dung (dev) không có trên bản build", () => {
  test("/dev/duyet và /api/dev/duyet trả 404", async ({ page, request, baseURL }) => {
    const res = await page.goto("/dev/duyet");
    expect(res?.status()).toBe(404);

    expect((await request.get("/api/dev/duyet")).status()).toBe(404);
    expect((await request.get("/api/dev/duyet?loai=kanji")).status()).toBe(404);
    const post = await request.post("/api/dev/duyet", {
      headers: { "Content-Type": "application/json", Origin: baseURL! },
      data: { loai: "kanji", id: "kanji:本", trang_thai: "duyet", meaning_vi: "x" },
    });
    expect(post.status()).toBe(404);
  });
});
