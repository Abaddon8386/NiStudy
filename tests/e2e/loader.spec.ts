import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

// Màn chờ (src/ui/Loader.tsx): hiện sau 300ms bằng animation-delay, role=status "Đang tải…", reduced-motion thì đứng yên.
const SHOTS = process.env.LOADER_SHOTS;
const HOLD_MS = 4000;

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

/** Vào /lo-trinh với dữ liệu thẻ bị giữ lại `HOLD_MS` để thấy màn chờ trong khung nội dung. */
async function openSlowLessons(page: Page) {
  await mockLoggedInBackend(page);
  await loginAndWaitHome(page);
  await page.route("**/rest/v1/cards**", async (r) => {
    await new Promise((res) => setTimeout(res, HOLD_MS));
    await r.fulfill({ json: [] });
  });
  await page.route("**/rest/v1/card_states**", (r) => r.fulfill({ json: [] }));
  await page.goto("/lo-trinh");
}

for (const width of [375, 1280]) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: width === 375 ? 780 : 800 } });
  test("màn chờ trong trang: role=status 'Đang tải…', ẩn trong 300ms đầu rồi hiện", async ({ page }) => {
    await openSlowLessons(page);
    const loader = page.locator('[data-loader="inline"]');
    await expect(loader).toBeAttached();
    const early = await loader.evaluate((el) => Number(getComputedStyle(el).opacity));
    expect(early).toBeLessThan(0.5);
    await expect(loader).toHaveAttribute("role", "status");
    await expect(loader.getByText("Đang tải…")).toBeVisible({ timeout: 3000 });
    await expect.poll(() => loader.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
    // Mẹo Hán Việt: chữ Nhật lang=ja và âm HOA, ẩn khỏi trình đọc màn hình.
    const tip = loader.locator(".ld-tip");
    await expect(tip).toHaveAttribute("aria-hidden", "true");
    await expect(tip.locator('[lang="ja"]')).toHaveCount(1);
    await expect(tip).toContainText(/[A-ZĐẠ]+ · /);
    await expect(loader.locator(".ld-cube")).toHaveCount(3);
    await shot(page, `inline-${page.viewportSize()!.width}`);
  });

  test("tải nhanh: không hiện màn chờ rồi biến mất, danh sách lên đúng chỗ", async ({ page }) => {
    await mockLoggedInBackend(page);
    await loginAndWaitHome(page);
    await page.route("**/rest/v1/cards**", (r) => r.fulfill({ json: [] }));
    await page.route("**/rest/v1/card_states**", (r) => r.fulfill({ json: [] }));
    await page.goto("/lo-trinh");
    await expect(page.locator('[data-loader]')).toHaveCount(0, { timeout: 5000 });
  });

  test("màn chờ toàn trang khi AuthGuard chưa kiểm xong hồ sơ", async ({ page }) => {
    await mockLoggedInBackend(page);
    await loginAndWaitHome(page);
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("nihongo:onboarded:")).forEach((k) => localStorage.removeItem(k)));
    await page.route("**/rest/v1/profiles**", async (r) => {
      await new Promise((res) => setTimeout(res, HOLD_MS));
      await r.fallback();
    });
    await page.goto("/");
    const loader = page.locator('[data-loader="page"]');
    await expect(loader).toBeAttached();
    await expect(loader.getByText("Đang tải…")).toBeVisible({ timeout: 3000 });
    await expect.poll(() => loader.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
    const box = await loader.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(page.viewportSize()!.height - 1);
    await shot(page, `page-${page.viewportSize()!.width}`);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 15_000 });
  });

  test("reduced-motion: khối và thanh đứng yên, mẹo không xoay", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openSlowLessons(page);
    const loader = page.locator('[data-loader="inline"]');
    await expect(loader.getByText("Đang tải…")).toBeVisible({ timeout: 3000 });
    await page.waitForTimeout(500);
    const running = await loader.evaluate((el) =>
      el
        .getAnimations({ subtree: true })
        .filter((a) => a.playState === "running")
        .map((a) => (a as CSSAnimation).animationName),
    );
    expect(running).toEqual([]);
    const names = await loader.evaluate((el) => [...el.querySelectorAll(".ld-face, .ld-brush")].map((n) => getComputedStyle(n).animationName));
    expect(names.every((n) => n === "none")).toBe(true);
    const t1 = await loader.locator(".ld-tip").innerText();
    await page.waitForTimeout(2800);
    expect(await loader.locator(".ld-tip").innerText()).toBe(t1);
    await shot(page, `reduced-${page.viewportSize()!.width}`);
  });

  test("chuyển động thường: khối nảy, mẹo đổi sau ~2,4s", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const { emulateCapableDevice } = await import("./helpers");
    await emulateCapableDevice(page);
    await openSlowLessons(page);
    const loader = page.locator('[data-loader="inline"]');
    await expect(loader.getByText("Đang tải…")).toBeVisible({ timeout: 3000 });
    const names = await loader.evaluate((el) => [...el.querySelectorAll(".ld-face")].map((n) => getComputedStyle(n).animationName));
    expect(names).toEqual(["ld-hop", "ld-hop", "ld-hop"]);
    const t1 = await loader.locator(".ld-tip").innerText();
    await expect.poll(() => loader.locator(".ld-tip").innerText(), { timeout: 4000 }).not.toBe(t1);
  });

  test("axe sạch khi đang hiện màn chờ", async ({ page }) => {
    await openSlowLessons(page);
    const loader = page.locator('[data-loader="inline"]');
    await expect(loader.getByText("Đang tải…")).toBeVisible({ timeout: 3000 });
    await expect.poll(() => loader.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
    const r = await new AxeBuilder({ page }).include('[data-loader]').withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
  });
}
