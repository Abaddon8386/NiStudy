import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

interface Item {
  card: { id: string; kind: string; level?: string | null };
  [k: string]: unknown;
}
interface Queue {
  due: Item[];
  new_done_today: number;
  new_candidates: Item[];
}

const sample = JSON.parse(readFileSync("tests/fixtures/queue-sample.json", "utf8")) as Queue;
// 1 từ vựng đến hạn, 1 kana mới (nhóm âm đục để không bị chặn ở hiragana cơ bản), 1 kanji mới.
const queue3: Queue = {
  ...sample,
  new_candidates: sample.new_candidates
    .filter((c) => c.card.kind !== "vocab")
    .map((c) => (c.card.kind === "kana" ? { ...c, details: { ...(c.details as object), grp: "dakuten" } } : c)) as Item[],
};

async function open(page: Page, queue: Queue) {
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/rpc/get_today_queue", (r) => r.fulfill({ json: queue }));
  await page.route("**/rest/v1/rpc/submit_reviews", (r) => {
    const body = JSON.parse(r.request().postData() ?? "{}") as { p_reviews: { review_id: string }[] };
    return r.fulfill({ json: body.p_reviews.map((x) => ({ review_id: x.review_id, status: "accepted" })) });
  });
  await loginAndWaitHome(page);
  await page.goto("/on-tap");
}

const start = (page: Page) => page.getByRole("button", { name: "Bắt đầu ôn" });
const flip = (page: Page) => page.getByRole("button", { name: /Lật thẻ/ });

test.describe("màn Hôm nay ôn", () => {
  test("đếm đúng thẻ đến hạn, thẻ mới, theo loại, mẫu thẻ không lộ đáp án", async ({ page }) => {
    await open(page, queue3);
    await expect(page.getByRole("heading", { level: 1, name: "Hôm nay ôn" })).toBeVisible();
    await expect(page.getByTestId("start-total")).toHaveText("3");
    await expect(page.getByTestId("start-due")).toHaveText("1 đến hạn");
    await expect(page.getByTestId("start-new")).toHaveText("2 thẻ mới");
    await expect(page.getByTestId("start-minutes")).toHaveText("Khoảng 1 phút");
    await expect(page.getByTestId("start-forget-note")).toContainText("Quên");
    for (const k of ["kana", "kanji", "vocab"]) await expect(page.getByTestId(`start-kind-${k}`)).toContainText("1");
    await expect(page.getByTestId("start-kind-grammar")).toHaveCount(0);
    const samples = page.getByTestId("start-samples");
    await expect(samples).toContainText("学生");
    await expect(samples).toContainText("い");
    await expect(samples).not.toContainText("sinh viên");
    await expect(samples).not.toContainText("がくせい");
    await expect(flip(page)).toHaveCount(0);
  });

  test("nút Bắt đầu ôn vào thẻ đầu trong 200ms; focus sẵn ở nút", async ({ page }) => {
    await open(page, queue3);
    await expect(start(page)).toBeFocused();
    const ms = await page.evaluate(async () => {
      const btn = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Bắt đầu ôn"))!;
      const t0 = performance.now();
      btn.click();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const ok = [...document.querySelectorAll("button")].some((b) => b.textContent?.includes("Lật thẻ"));
      return ok ? performance.now() - t0 : -1;
    });
    expect(ms).toBeGreaterThanOrEqual(0);
    expect(ms).toBeLessThanOrEqual(200);
    await expect(page.locator("header p[aria-live]")).toContainText("1 / 3");
  });

  test("Enter và Space bắt đầu phiên kể cả khi focus không ở nút", async ({ page }) => {
    await open(page, queue3);
    await expect(start(page)).toBeVisible();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press("Enter");
    await expect(flip(page)).toBeVisible();
    await page.waitForTimeout(300); // chờ snapshot ghi nền
    await page.reload();
    // Tải lại giữa chừng: phiên được lưu từ lúc bắt đầu nên tiếp tục thẳng vào thẻ, không qua màn tóm tắt.
    await expect(flip(page)).toBeVisible();
    await expect(start(page)).toHaveCount(0);
  });

  test("Space khi focus ở trang (không ở nút) bắt đầu; tải lại trước khi bắt đầu vẫn hiện màn tóm tắt", async ({ page }) => {
    await open(page, queue3);
    await expect(start(page)).toBeVisible();
    await page.reload();
    await expect(start(page)).toBeVisible();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press("Space");
    await expect(flip(page)).toBeVisible();
  });

  test("khôi phục phiên dở: bỏ qua màn tóm tắt, giữ đúng thẻ đang ôn", async ({ page }) => {
    await open(page, queue3);
    await start(page).click();
    await expect(flip(page)).toBeVisible();
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: /^Nhớ/ })).toBeVisible();
    await page.keyboard.press("3");
    await expect(page.locator("header p[aria-live]")).toContainText("2 / 3");
    await page.waitForTimeout(300); // chờ snapshot ghi nền
    await page.reload();
    await expect(page.locator("header p[aria-live]")).toContainText("2 / 3");
    await expect(start(page)).toHaveCount(0);
  });

  for (const [w, h] of [[375, 812], [1440, 900]] as const) {
    test(`axe 0 vi phạm, không tràn ngang, nút ≥44px ở ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page, queue3);
      await expect(start(page)).toBeVisible();
      await page.waitForTimeout(500);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over).toBeLessThanOrEqual(0);
      const box = await start(page).boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    });
  }
});

test.describe("hết thẻ", () => {
  test("gợi ý Đọc, Nghe, Trắc nghiệm; không bịa giờ có thẻ kế tiếp; axe sạch", async ({ page }) => {
    await open(page, { due: [], new_done_today: 0, new_candidates: [] });
    await expect(page.getByText("Hôm nay không còn thẻ cần ôn.")).toBeVisible();
    await expect(start(page)).toHaveCount(0);
    const next = page.getByTestId("empty-next");
    await expect(next.getByRole("link", { name: /Đọc/ })).toHaveAttribute("href", "/doc");
    await expect(next.getByRole("link", { name: /Nghe/ })).toHaveAttribute("href", "/nghe");
    await expect(next.getByRole("link", { name: /Kiểm tra/ })).toHaveAttribute("href", "/trac-nghiem");
    await page.waitForTimeout(500);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
  });
});
