import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { beginReview, loginAndWaitHome, mockLoggedInBackend } from "./helpers";

interface Queue {
  due: unknown[];
  new_done_today: number;
  new_candidates: unknown[];
}
const sample = JSON.parse(readFileSync("tests/fixtures/queue-sample.json", "utf8")) as Queue;

const EMPTY: Queue = { due: [], new_done_today: 0, new_candidates: [] };
const ONE_DUE: Queue = { due: sample.due.slice(0, 1), new_done_today: 0, new_candidates: [] };

async function open(page: Page, queue: Queue, level: "N5" | "N4" = "N5") {
  const backend = await mockLoggedInBackend(page);
  backend.row.level = level;
  await page.route("**/rest/v1/rpc/get_today_queue", (r) => r.fulfill({ json: queue }));
  await page.route("**/rest/v1/rpc/get_dashboard", (r) => r.fulfill({ status: 500, json: {} }));
  await page.route("**/rest/v1/rpc/submit_reviews", (r) => {
    const body = JSON.parse(r.request().postData() ?? "{}") as { p_reviews: { review_id: string }[] };
    return r.fulfill({ json: body.p_reviews.map((x) => ({ review_id: x.review_id, status: "accepted" })) });
  });
  await loginAndWaitHome(page);
  await page.goto("/on-tap");
  return backend;
}

const axe = (page: Page) => new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();

test.describe("đề nghị chuyển cấp (FR-06)", () => {
  test("N5 hết thẻ mới: màn hết thẻ có nút, bấm thì lưu N4 và hiện xác nhận", async ({ page }) => {
    const backend = await open(page, EMPTY);
    const offer = page.getByTestId("level-offer");
    await expect(offer).toContainText("Bạn đã học hết thẻ mới của N5.");
    await page.waitForTimeout(500);
    expect((await axe(page)).violations.map((v) => v.id)).toEqual([]);
    const btn = offer.getByRole("button", { name: "Chuyển sang N4" });
    expect((await btn.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await btn.click();
    await expect(offer.getByRole("status")).toContainText("Đã chuyển sang N4. Thẻ đã học vẫn đến hạn như cũ.");
    expect(backend.patches).toContainEqual({ level: "N4" });
    await expect(offer.getByRole("button", { name: "Học thẻ N4 ngay" })).toBeVisible();
    await Promise.all([page.waitForURL("**/on-tap"), offer.getByRole("button", { name: "Học thẻ N4 ngay" }).click()]);
  });

  test("lưu lỗi: báo lỗi, nút dùng lại được", async ({ page }) => {
    const backend = await open(page, EMPTY);
    backend.failPatch = true;
    const offer = page.getByTestId("level-offer");
    await offer.getByRole("button", { name: "Chuyển sang N4" }).click();
    await expect(offer.getByRole("alert")).toContainText("Chưa chuyển được cấp");
    const btn = offer.getByRole("button", { name: "Chuyển sang N4" });
    await expect(btn).toBeEnabled();
    backend.failPatch = false;
    await btn.click();
    await expect(offer.getByRole("status")).toContainText("Đã chuyển sang N4");
  });

  test("N4 hết thẻ mới: chỉ có câu báo, không nút chuyển cấp", async ({ page }) => {
    await open(page, EMPTY, "N4");
    const offer = page.getByTestId("level-offer");
    await expect(offer).toContainText("Bạn đã học hết nội dung N4 hiện có. Thẻ đã học vẫn đến hạn để ôn.");
    await expect(offer.getByRole("button")).toHaveCount(0);
    await page.waitForTimeout(500);
    expect((await axe(page)).violations.map((v) => v.id)).toEqual([]);
  });

  test("N4 còn thẻ đến hạn, hết thẻ mới: Hôm nay ôn và tổng kết không lặp câu đã học hết", async ({ page }) => {
    await open(page, ONE_DUE, "N4");
    await expect(page.getByTestId("review-start")).toBeVisible();
    await expect(page.getByTestId("level-offer")).toHaveCount(0);
    await beginReview(page);
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: /^Nhớ/ })).toBeVisible();
    await page.keyboard.press("3");
    await expect(page.getByRole("heading", { name: "Xong rồi." })).toBeVisible();
    await expect(page.getByTestId("level-offer")).toHaveCount(0);
  });

  test("còn thẻ mới chưa học: không có đề nghị", async ({ page }) => {
    await open(page, { ...EMPTY, new_candidates: sample.new_candidates.slice(0, 1) });
    await beginReview(page);
    await expect(page.getByTestId("level-offer")).toHaveCount(0);
  });

  test("còn thẻ đến hạn nhưng hết thẻ mới: tổng kết cuối phiên có nút", async ({ page }) => {
    await open(page, ONE_DUE);
    await beginReview(page);
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: /^Nhớ/ })).toBeVisible();
    await page.keyboard.press("3");
    const offer = page.getByTestId("level-offer");
    await expect(offer.getByRole("button", { name: "Chuyển sang N4" })).toBeVisible();
    await page.waitForTimeout(1500);
    expect((await axe(page)).violations.map((v) => v.id)).toEqual([]);
  });

  test("màn Hôm nay ôn: hết thẻ mới thì có nút Chuyển sang N4 (nút Bắt đầu vẫn ở trên)", async ({ page }) => {
    await open(page, ONE_DUE);
    const offer = page.getByTestId("level-offer");
    await expect(offer.getByRole("button", { name: "Chuyển sang N4" })).toBeVisible();
    const start = (await page.getByRole("button", { name: "Bắt đầu ôn" }).boundingBox())!;
    const o = (await offer.boundingBox())!;
    expect(start.y).toBeLessThan(o.y);
    expect((await offer.getByRole("button", { name: "Chuyển sang N4" }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.waitForTimeout(500);
    expect((await axe(page)).violations.map((v) => v.id)).toEqual([]);
  });

  test("màn Hôm nay ôn: còn thẻ mới thì không có đề nghị", async ({ page }) => {
    await open(page, { ...ONE_DUE, new_candidates: sample.new_candidates.slice(0, 1) });
    await expect(page.getByTestId("review-start")).toBeVisible();
    await expect(page.getByTestId("level-offer")).toHaveCount(0);
  });

  for (const [w, h] of [[375, 667], [1280, 800]] as const) {
    test(`ảnh màn Hôm nay ôn có đề nghị ở ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page, ONE_DUE);
      await expect(page.getByTestId("level-offer")).toBeVisible();
      await page.waitForTimeout(500);
      await page.screenshot({ path: `C:/Users/hai/.local/share/nihongo-visual-audit/fr06/start-${w === 375 ? 375 : 1280}.png`, fullPage: true });
    });
  }
});
