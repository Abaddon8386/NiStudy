import { expect, test } from "@playwright/test";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

const FEEDBACK = "https://github.com/Abaddon8386/NiStudy/issues/new?template=beta-feedback.yml";

test("Cài đặt có liên kết Góp ý mở tab mới", async ({ page }) => {
  await mockLoggedInBackend(page, true);
  await loginAndWaitHome(page);
  await page.goto("/cai-dat");
  const link = page.getByRole("link", { name: /Gửi góp ý/ });
  await expect(link).toHaveAttribute("href", FEEDBACK);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", /noopener/);
});

for (const path of ["/gioi-thieu", "/chinh-sach-rieng-tu", "/dieu-khoan"]) {
  test(`${path} có liên kết Góp ý ở chân trang`, async ({ page }) => {
    await page.goto(path);
    const link = page.getByRole("link", { name: /^Góp ý/ });
    await expect(link).toHaveAttribute("href", FEEDBACK);
    await expect(link).toHaveAttribute("target", "_blank");
  });
}
