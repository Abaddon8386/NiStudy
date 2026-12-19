import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { beginReview, loginAndWaitHome, mockLoggedInBackend } from "./helpers";

// Gợi ý theo tầng ở mặt trước thẻ ôn (vocab, kanji); kana không có.

const SHOTS = process.env.HINTS_SHOTS;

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
// Thứ tự phiên: thẻ đến hạn vocab:1 (学生), rồi thẻ mới. Kana nhóm âm đục để không bị chặn ở hiragana cơ bản.
const kanaNew = sample.new_candidates
  .filter((c) => c.card.kind === "kana")
  .map((c) => ({ ...c, details: { ...(c.details as object), grp: "dakuten" } })) as Item[];
const kanjiNew = sample.new_candidates.filter((c) => c.card.id === "kanji:学");

async function open(page: Page, queue: Queue) {
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/rpc/get_today_queue", (r) => r.fulfill({ json: queue }));
  await page.route("**/rest/v1/rpc/submit_reviews", (r) => {
    const body = JSON.parse(r.request().postData() ?? "{}") as { p_reviews: { review_id: string }[] };
    return r.fulfill({ json: body.p_reviews.map((x) => ({ review_id: x.review_id, status: "accepted" })) });
  });
  await loginAndWaitHome(page);
  await page.goto("/on-tap");
  await beginReview(page);
}

const flipBtn = (page: Page) => page.getByRole("button", { name: /Lật thẻ/ });
const hintBtn = (page: Page) => page.getByTestId("hint-btn");
const tiers = (page: Page) => page.getByTestId("hint-tier");
const flipY = async (page: Page) => (await flipBtn(page).boundingBox())!.y;

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()?.width}.png` });
}

test.describe("gợi ý theo tầng", () => {
  test("vocab có kanji: lộ 2 tầng rồi nút ẩn, Lật thẻ đứng yên, mặt sau báo số gợi ý", async ({ page }) => {
    await open(page, { ...sample, new_candidates: [...kanjiNew, ...kanaNew] });
    await expect(hintBtn(page)).toHaveText(/Gợi ý \(1\/2\)/);
    await expect(tiers(page)).toHaveCount(0);
    await page.waitForTimeout(600); // chờ thẻ vào xong
    const y0 = await flipY(page);

    await hintBtn(page).click();
    await expect(tiers(page)).toHaveCount(1);
    await expect(tiers(page).first()).toContainText("がくせい");
    await expect(hintBtn(page)).toHaveText(/Gợi ý \(2\/2\)/);
    expect(Math.abs((await flipY(page)) - y0)).toBeLessThanOrEqual(1);

    await hintBtn(page).click();
    await expect(tiers(page)).toHaveCount(2);
    await expect(tiers(page).nth(1)).toContainText("s… v…");
    await expect(hintBtn(page)).toHaveCount(0);
    expect(Math.abs((await flipY(page)) - y0)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await shot(page, "vocab-2-tang");

    await page.waitForTimeout(1300);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);

    await flipBtn(page).click();
    await expect(page.getByTestId("hints-used")).toHaveText("Đã xem 2 gợi ý — cân nhắc chọn Khó nhớ.");
  });

  test("điện thoại 375px: không tràn ngang, Lật thẻ đứng yên", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await open(page, { ...sample, new_candidates: [...kanjiNew, ...kanaNew] });
    await page.waitForTimeout(600);
    const y0 = await flipY(page);
    await hintBtn(page).click();
    await hintBtn(page).click();
    await expect(tiers(page)).toHaveCount(2);
    expect(Math.abs((await flipY(page)) - y0)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await shot(page, "vocab-2-tang");
  });

  test("phím H lộ tầng kế; thẻ kế tiếp reset về 0; không báo khi chưa xem", async ({ page }) => {
    await open(page, { ...sample, new_candidates: [...kanjiNew, ...kanaNew] });
    await page.keyboard.press("h");
    await expect(tiers(page)).toHaveCount(1);
    await page.keyboard.press("H");
    await expect(tiers(page)).toHaveCount(2);
    await page.keyboard.press("h");
    await expect(tiers(page)).toHaveCount(2);
    await page.keyboard.press("Space");
    await expect(page.getByTestId("hints-used")).toContainText("Đã xem 2 gợi ý");
    await page.keyboard.press("3");
    // Thẻ kana (người dùng chưa biết kana học kana trước): không có gợi ý; phím H không làm gì.
    await expect(flipBtn(page)).toBeVisible();
    await expect(page.getByTestId("card-hints")).toHaveCount(0);
    await page.keyboard.press("h");
    await expect(tiers(page)).toHaveCount(0);
    await page.keyboard.press("Space");
    await expect(page.getByTestId("hints-used")).toHaveCount(0);
    await page.keyboard.press("3");
    // Thẻ kanji: về 0 tầng, nút lại là 1/2.
    await expect(flipBtn(page)).toBeVisible();
    await expect(tiers(page)).toHaveCount(0);
    await expect(hintBtn(page)).toHaveText(/Gợi ý \(1\/2\)/);
    await hintBtn(page).click();
    await expect(tiers(page).first()).toContainText("学生（がくせい）");
    await hintBtn(page).click();
    await expect(tiers(page).nth(1)).toContainText("H…");
    await shot(page, "kanji-2-tang");
    await page.keyboard.press("Space");
    await expect(page.getByTestId("hints-used")).toContainText("Đã xem 2 gợi ý");
  });
});
