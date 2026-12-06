import { expect, test } from "@playwright/test";

// Chỉ kiểm 404 tùy biến. Error boundary (error.tsx/global-error.tsx) không có cách gây lỗi render sạch
// mà không thêm route thử vào bản production, nên chỉ kiểm bằng unit (report-error) + typecheck/build.
test.describe("trang 404 tùy biến", () => {
  for (const path of ["/khong-ton-tai", "/ngu-phap/khong-co-bai-nay-xyz/a/b"]) {
    test(`${path} trả 404 và hiện trang tùy biến`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(404);
      await expect(page.getByRole("heading", { level: 1, name: "Không tìm thấy trang" })).toBeVisible();
      const home = page.getByRole("link", { name: "Về trang chính" });
      await expect(home).toHaveAttribute("href", "/");
      const box = await home.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    });
  }
});
