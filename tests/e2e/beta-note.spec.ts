import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

const dash = {
  due_count: 24,
  new_done_today: 6,
  new_per_day: 10,
  review_limit: 100,
  streak: 6,
  total_days: 19,
  xp_total: 1234,
  xp_today: 33,
  median_seconds_7d: null,
  exam_date: null,
  studied_today: true,
  level: "N4",
  study_days_35: [],
};

async function open(page: import("@playwright/test").Page) {
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/rpc/get_dashboard", (route) => route.fulfill({ json: dash }));
  await loginAndWaitHome(page);
}

for (const width of [375, 1280]) {
  test.describe(`ghi chú bản thử ${width}px`, () => {
    test.use({ viewport: { width, height: 800 } });

    test("hiện, link góp ý đúng, đóng thì ẩn và nhớ sau khi tải lại", async ({ page }) => {
      await open(page);
      const note = page.getByRole("complementary", { name: "Ghi chú bản thử" });
      await expect(note).toBeVisible();
      await expect(note).toContainText("Nghĩa tiếng Việt và bài học chưa được người bản ngữ soát, có thể còn sai.");
      const link = note.getByRole("link", { name: /Góp ý/ });
      await expect(link).toHaveAttribute("href", /github\.com\/Abaddon8386\/NiStudy\/issues\/new/);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", "noopener noreferrer");
      await expect(link).toHaveAccessibleName("Góp ý (mở tab mới) ↗".replace(" ↗", ""));

      await page.waitForTimeout(1400); // chờ hiện dần xong để đo tương phản đúng (như dashboard.spec)
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(results.violations).toEqual([]);

      const close = note.getByRole("button", { name: "Ẩn ghi chú bản thử" });
      const box = await close.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
      await close.click();
      await expect(note).toHaveCount(0);
      expect(await page.evaluate(() => localStorage.getItem("nihongo:beta-note-hidden"))).toBe("1");

      await page.reload();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("complementary", { name: "Ghi chú bản thử" })).toHaveCount(0);
    });
  });
}
