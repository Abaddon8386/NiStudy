import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  { path: "/chinh-sach-rieng-tu", title: /Chính sách quyền riêng tư/, h1: "Chính sách quyền riêng tư" },
  { path: "/dieu-khoan", title: /Điều khoản sử dụng/, h1: "Điều khoản sử dụng" },
] as const;

for (const p of PAGES) {
  test(`${p.path} mở được khi chưa đăng nhập, có tiêu đề`, async ({ page }) => {
    await page.goto(p.path);
    await expect(page).toHaveURL(new RegExp(`${p.path}$`));
    await expect(page).toHaveTitle(p.title);
    await expect(page.getByRole("heading", { level: 1, name: p.h1 })).toBeVisible();
  });

  for (const [name, size] of [
    ["1280px", { width: 1280, height: 800 }],
    ["375px", { width: 375, height: 812 }],
  ] as const) {
    test(`${p.path} axe 0 vi phạm, không tràn ngang ở ${name}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto(p.path);
      await expect(page.getByRole("heading", { level: 1, name: p.h1 })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(r.violations).toEqual([]);
    });
  }
}

test("chân màn đăng nhập trỏ đúng tới chính sách và điều khoản", async ({ page }) => {
  await page.goto("/dang-nhap");
  await expect(page.getByRole("link", { name: "Chính sách quyền riêng tư" })).toHaveAttribute(
    "href",
    "/chinh-sach-rieng-tu",
  );
  await expect(page.getByRole("link", { name: "Điều khoản", exact: true })).toHaveAttribute("href", "/dieu-khoan");
});

test("chân trang giới thiệu có liên kết tới hai trang", async ({ page }) => {
  await page.goto("/gioi-thieu");
  const foot = page.locator(".lp-foot");
  await expect(foot.getByRole("link", { name: "Chính sách quyền riêng tư" })).toHaveAttribute("href", "/chinh-sach-rieng-tu");
  await expect(foot.getByRole("link", { name: "Điều khoản" })).toHaveAttribute("href", "/dieu-khoan");
});
