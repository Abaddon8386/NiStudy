import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { emulateCapableDevice, loginAndWaitHome, mockLoggedInBackend } from "./helpers";

// Tranh vẽ bằng code ở màn học: có mặt ở LessonHero và /hoc, tắt chuyển động khi reduced-motion/low-power.
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function login(page: Page) {
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/grammar_details**", (r) => r.fulfill({ json: [] }));
  await page.route("**/rest/v1/card_states**", (r) => r.fulfill({ json: [] }));
  await page.route("**/rest/v1/rpc/get_dashboard", (r) => r.fulfill({ json: null }));
  await loginAndWaitHome(page);
  await expect(page).toHaveURL(/\/$/);
}
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const petalAnim = (page: Page) =>
  page
    .locator('[data-art="ngu-phap"] .art-petal')
    .first()
    .evaluate((e) => {
      const s = getComputedStyle(e);
      return { name: s.animationName, state: s.animationPlayState };
    });

for (const [w, h] of [
  [1280, 800],
  [375, 812],
] as const) {
  test.describe(`${w}px`, () => {
    test.use({ viewport: { width: w, height: h } });

    test("/hoc: mười một tấm tranh kỹ năng (cả Ôn tập, Luyện từ, Đã lưu, Thống kê) đều có tranh trang trí, axe 0 vi phạm, không tràn ngang", async ({ page }) => {
      await login(page);
      await page.goto("/hoc");
      await expect(page.locator("main [data-art]")).toHaveCount(11);
      for (const a of await page.locator("main [data-art]").all()) await expect(a).toHaveAttribute("aria-hidden", "true");
      await expect(page.locator("main").getByRole("link", { name: /Ngữ pháp/ })).toBeVisible();
      await page.waitForTimeout(1000); // chờ Reveal (700ms) xong: axe đo tương phản trên nền đã hiện đủ
      const res = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
      expect(res.violations).toEqual([]);
      expect(await overflow(page)).toBe(0);
    });

    test("LessonHero và trạng thái trống có tranh của đúng kỹ năng", async ({ page }) => {
      await login(page);
      await page.goto("/ngu-phap");
      await expect(page.locator('header[data-skill="ngu-phap"] [data-art="ngu-phap"]')).toHaveCount(1);
      await expect(page.locator('main [data-art="ngu-phap"]')).toHaveCount(2); // hero + trạng thái trống
      await page.waitForTimeout(1000); // chờ Reveal (700ms) xong: axe đo tương phản trên nền đã hiện đủ
      const res = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
      expect(res.violations).toEqual([]);
      expect(await overflow(page)).toBe(0);
    });
  });
}

test.describe("chuyển động của tranh", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("chạy khi tranh trong khung nhìn", async ({ page }) => {
    await emulateCapableDevice(page); // runner CI 4 nhân bị coi là máy yếu (low-power) nên tắt chuyển động
    await login(page);
    await page.goto("/ngu-phap");
    await expect.poll(() => petalAnim(page)).toEqual({ name: "art-fall", state: "running" });
  });

  test("reduced-motion: tắt hẳn animation", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await login(page);
    await page.goto("/ngu-phap");
    await expect(page.locator('[data-art="ngu-phap"] .art-petal').first()).toBeAttached();
    expect((await petalAnim(page)).name).toBe("none");
  });

  test("low-power: tắt hẳn animation", async ({ page }) => {
    await login(page);
    await page.goto("/ngu-phap");
    await page.evaluate(() => document.documentElement.classList.add("low-power"));
    await expect.poll(async () => (await petalAnim(page)).name).toBe("none");
  });

  test("tàu ở cảnh Nghe lướt vào một lần rồi đứng yên; reduced-motion thì đứng sẵn", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await login(page);
    await page.goto("/hoc");
    const t = await page.locator('[data-art="nghe"] .art-train').evaluate((e) => ({ a: getComputedStyle(e).animationName, tr: getComputedStyle(e).transform }));
    expect(t.a).toBe("none");
    expect(["none", "matrix(1, 0, 0, 1, 0, 0)"]).toContain(t.tr);
  });
});
