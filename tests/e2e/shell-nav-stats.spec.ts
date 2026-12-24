import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

const dash = (o: object = {}) => ({
  due_count: 12,
  new_done_today: 3,
  new_per_day: 10,
  review_limit: 100,
  streak: 5,
  total_days: 9,
  xp_total: 400,
  xp_today: 30,
  median_seconds_7d: null,
  exam_date: null,
  studied_today: true,
  ...o,
});

async function open(page: Page, d: object | "fail", counter?: { n: number }) {
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/rpc/get_dashboard", (route) => {
    if (counter) counter.n++;
    return d === "fail" ? route.abort("failed") : route.fulfill({ json: d });
  });
  await loginAndWaitHome(page);
}

test.describe("thanh bên: số liệu từ get_dashboard (1280px)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("khối logo có chuỗi ngày + XP, Ôn tập có huy hiệu, Hôm nay có vòng thẻ mới", async ({ page }) => {
    await open(page, dash());
    const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
    const brand = page.getByTestId("side-brand");
    await expect(brand).toContainText("5 ngày");
    await expect(brand).toContainText("XP hôm nay");
    await expect(brand).toContainText("30");
    await expect(nav.getByTestId("due-badge")).toHaveText("12");
    const review = nav.getByRole("link", { name: "Ôn tập" });
    await expect(review).toHaveAccessibleDescription("12 thẻ đến hạn hôm nay");
    await expect(nav.getByTestId("new-ring")).toHaveText("3/10");
    await expect(nav.getByTestId("new-ring")).toHaveAttribute("title", "Thẻ mới hôm nay: 3/10");
    await expect(nav.getByRole("link", { name: "Hôm nay" })).toContainText("thẻ mới");
    await expect(nav.getByRole("link", { name: "Hôm nay" })).toHaveAccessibleDescription("Đã học 3 trên 10 thẻ mới hôm nay");
    // Tên truy cập của liên kết không bị số làm đổi.
    await expect(nav.getByRole("link", { name: "Ôn tập", exact: true })).toHaveCount(1);
  });

  test("tiêu đề nhóm ≥14px và Kiểm tra khác màu Hôm nay", async ({ page }) => {
    await open(page, dash());
    const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
    for (const t of ["Hằng ngày", "Kỹ năng"]) {
      const h = nav.getByText(t, { exact: true });
      await expect(h).toBeVisible();
      expect(await h.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(14);
    }
    const bg = (name: string) =>
      nav.getByRole("link", { name }).locator("span[lang=ja]").evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(await bg("Kiểm tra")).not.toBe(await bg("Hôm nay"));
  });

  test("mục đang mở là thẻ lún màu kỹ năng", async ({ page }) => {
    await open(page, dash());
    const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
    const cur = nav.locator("[aria-current=page]");
    await expect(cur).toHaveClass(/press-3d/);
    const bg = await cur.evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(bg).not.toBe("rgba(0, 0, 0, 0)");
  });

  test("0 thẻ đến hạn: ẩn huy hiệu", async ({ page }) => {
    await open(page, dash({ due_count: 0 }));
    await expect(page.getByTestId("side-brand")).toContainText("5 ngày");
    await expect(page.getByRole("navigation", { name: "Điều hướng chính" }).getByTestId("due-badge")).toHaveCount(0);
  });

  test("lỗi get_dashboard: ẩn mọi số, khung vẫn dùng được", async ({ page }) => {
    await open(page, "fail");
    const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
    await expect(nav.getByRole("link", { name: "Ôn tập" })).toBeVisible();
    await expect(nav.getByTestId("due-badge")).toHaveCount(0);
    await expect(nav.getByTestId("new-ring")).toHaveCount(0);
    await expect(page.getByTestId("side-stats")).toHaveCount(0);
  });

  test("đổi trang không gọi lại get_dashboard từ thanh bên", async ({ page }) => {
    const counter = { n: 0 };
    await mockLoggedInBackend(page);
    await page.route("**/rest/v1/rpc/get_today_queue", (r) => r.fulfill({ json: { due: [], new_done_today: 0, new_candidates: [] } }));
    await page.route("**/rest/v1/rpc/get_dashboard", (r) => {
      counter.n++;
      return r.fulfill({ json: dash() });
    });
    await loginAndWaitHome(page);
    await expect(page.getByRole("navigation", { name: "Điều hướng chính" }).first().getByTestId("due-badge")).toHaveText("12");
    await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Cài đặt" }).click();
    await expect(page).toHaveURL(/\/cai-dat$/);
    await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Kaiwa" }).click();
    await expect(page).toHaveURL(/\/kaiwa$/);
    // Trang chính tự gọi một lần; thanh bên một lần. Qua /cai-dat và /kaiwa không thêm lần nào.
    expect(counter.n).toBeLessThanOrEqual(2);
  });

  test("axe 0 lỗi", async ({ page }) => {
    await open(page, dash());
    await expect(page.getByRole("navigation", { name: "Điều hướng chính" }).first().getByTestId("due-badge")).toHaveText("12");
    await page.waitForTimeout(800);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
  });
});

test.describe("thanh đáy điện thoại: huy hiệu Ôn tập (375px)", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("hiện số thẻ đến hạn trên Ôn tập, tên liên kết không đổi", async ({ page }) => {
    await open(page, dash());
    const bottom = page.locator("[data-app-bottom-nav]");
    await expect(bottom.getByTestId("due-badge")).toHaveText("12");
    await expect(bottom.getByRole("link", { name: "Ôn tập", exact: true })).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
});
