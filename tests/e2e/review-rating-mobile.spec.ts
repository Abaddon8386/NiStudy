import { expect, test, type Page } from "@playwright/test";
import { beginReview, loginAndWaitHome, mockLoggedInBackend } from "./helpers";

/**
 * UI-02: ở điện thoại 375×812, sau khi lật thẻ kanji/ngữ pháp, cả 4 nút chấm phải nằm trọn trong màn hình
 * (không phải cuộn mới thấy). SHOT_DIR=<thư mục> thì lưu ảnh mỗi thẻ sau khi lật.
 */

const state = {
  due: "2026-11-17T22:00:00+00:00",
  stability: 2.5,
  difficulty: 5,
  elapsed_days: 1,
  scheduled_days: 1,
  learning_steps: 0,
  reps: 2,
  lapses: 0,
  state: 2,
  last_review: "2026-11-16T22:00:00+00:00",
};

const kanji = {
  card: { id: "kanji:一", kind: "kanji", level: "N5" },
  state,
  details: {
    kanji: "一",
    han_viet_main: "NHẤT",
    han_viet_other: [],
    han_viet_source: "kanjidic2",
    meaning_vi: "một; thứ nhất",
    on_readings: ["イチ", "イツ"],
    kun_readings: ["ひと-", "ひと.つ"],
    examples: [
      { word: "一つ", reading: "ひとつ", meaning_vi: "một cái" },
      { word: "一月", reading: "いちがつ", meaning_vi: "tháng Một" },
      { word: "一人", reading: "ひとり", meaning_vi: "một người" },
    ],
  },
};

const grammarDetails = (point_id: string, title: string) => ({
  point_id,
  level: "N5",
  sort: 1,
  title,
  pattern: "N1 は N2 です",
  meaning_vi: "N1 là N2",
  explanation: [
    { heading: "Cách dùng", body: "Dùng để nói A là B. Trợ từ は đánh dấu chủ đề của câu." },
    { body: "Câu phủ định dùng じゃありません." },
  ],
  notes: ["Trợ từ は đọc là wa."],
  examples: [
    { ja: "私は学生です。", ruby: "私[わたし]は学生[がくせい]です。", vi: "Tôi là sinh viên." },
    { ja: "これはペンです。", ruby: "これはペンです。", vi: "Đây là cái bút." },
  ],
  exercises: [
    { type: "cloze", prompt_ja: "私＿＿学生です。", answer: "は", choices: ["は", "が", "を", "に"], vi: "Tôi là sinh viên." },
  ],
});

const queue = {
  due: [
    kanji,
    { card: { id: "grammar:wa-desu", kind: "grammar", level: "N5" }, state, details: grammarDetails("wa-desu", "AはBです") },
  ],
  new_done_today: 0,
  new_candidates: [
    { card: { id: "grammar:no-possessive", kind: "grammar", level: "N5" }, details: grammarDetails("no-possessive", "AのB") },
  ],
};

async function expectRatingsInViewport(page: Page, shot: string) {
  await page.keyboard.press("Space");
  const ratings = ["Quên", "Khó nhớ", "Nhớ", "Dễ"].map((n) => page.getByRole("button", { name: new RegExp(`^${n}`) }));
  await expect(ratings[3]).toBeVisible();
  await page.waitForTimeout(500); // chờ hiệu ứng lật và hiện nút
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${shot}.png` });
  const vh = page.viewportSize()!.height;
  for (const b of ratings) {
    const box = (await b.boundingBox())!;
    expect.soft(box.y, `${shot}: nút chấm bắt đầu trong màn hình`).toBeGreaterThanOrEqual(0);
    expect.soft(box.y + box.height, `${shot}: nút chấm không rơi dưới mép`).toBeLessThanOrEqual(vh);
  }
}

test("375×812: sau khi lật thẻ kanji và ngữ pháp, 4 nút chấm nằm trọn trong màn hình", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/rpc/get_today_queue", (r) => r.fulfill({ json: queue }));
  await page.route("**/rest/v1/rpc/submit_reviews", (r) => {
    const body = JSON.parse(r.request().postData() ?? "{}") as { p_reviews: { review_id: string }[] };
    return r.fulfill({ json: body.p_reviews.map((x) => ({ review_id: x.review_id, status: "accepted" })) });
  });
  await loginAndWaitHome(page);
  await page.goto("/on-tap");
  await beginReview(page);

  await expectRatingsInViewport(page, "kanji-back-375");
  await page.keyboard.press("3");
  await expect(page.locator("header p[aria-live]")).toContainText("2 / 3");
  await expect(page.getByRole("button", { name: /Lật thẻ/ })).toBeVisible();
  await expectRatingsInViewport(page, "grammar-due-back-375");
  await page.keyboard.press("3");
  await expect(page.locator("header p[aria-live]")).toContainText("3 / 3");
  await expect(page.getByRole("button", { name: /Lật thẻ/ })).toBeVisible();
  await expectRatingsInViewport(page, "grammar-new-back-375");
  // Nút cuối vẫn bấm được (không bị lớp khác che).
  await page.getByRole("button", { name: /^Dễ/ }).click();
  await expect(page.getByRole("heading", { name: "Xong rồi." })).toBeVisible();
});

async function openReview(page: Page) {
  await page.setViewportSize({ width: 375, height: 812 });
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/rpc/get_today_queue", (r) => r.fulfill({ json: queue }));
  await page.route("**/rest/v1/rpc/submit_reviews", (r) => {
    const body = JSON.parse(r.request().postData() ?? "{}") as { p_reviews: { review_id: string }[] };
    return r.fulfill({ json: body.p_reviews.map((x) => ({ review_id: x.review_id, status: "accepted" })) });
  });
  await loginAndWaitHome(page);
  await page.goto("/on-tap");
}

test("UI-11: ở 375px mỗi ô loại thẻ ở màn Hôm nay ôn gọn một dòng", async ({ page }) => {
  await openReview(page);
  const items = page.locator('[data-testid^="start-kind-"]');
  await expect(items.first()).toBeVisible();
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/start-chips-375.png` });
  for (const li of await items.all()) {
    const label = li.locator("span").nth(1);
    const h = (await label.boundingBox())!.height;
    expect(h, "nhãn loại thẻ một dòng").toBeLessThan(24);
    expect((await li.boundingBox())!.height).toBeLessThan(64);
  }
});

test("UI-11: bấm Quên (mẫu số tăng) báo thẻ quay lại; bấm Nhớ thì không", async ({ page }) => {
  await openReview(page);
  await beginReview(page);
  const note = page.getByTestId("requeue-note");
  const live = page.getByTestId("requeue-live");
  const flipBtn = page.getByRole("button", { name: /Lật thẻ/ });
  await expect(flipBtn).toBeVisible();
  const header = page.locator("header").first();
  const before = (await header.boundingBox())!;

  await page.keyboard.press("Space");
  await page.keyboard.press("3"); // Nhớ: mẫu số giữ nguyên
  await expect(page.locator("header p[aria-live]")).toContainText("2 / 3");
  await expect(note).toHaveCount(0);
  await expect(live).toHaveText("");

  await page.keyboard.press("Space");
  await page.keyboard.press("1"); // Quên: 3 → 4
  await expect(page.locator("header p[aria-live]")).toContainText("3 / 4");
  await expect(note).toBeVisible();
  await expect(note).toContainText("quay lại cuối phiên");
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/requeue-note-375.png` });
  await expect(live).toContainText("quay lại cuối phiên");
  // Badge nằm ngoài luồng: header không đổi kích thước, nên thẻ và nút bên dưới không nhích.
  expect(await note.evaluate((e) => getComputedStyle(e).position)).toBe("absolute");
  const after = (await header.boundingBox())!;
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(after.height - before.height)).toBeLessThanOrEqual(1);
  // Tự ẩn sau ≤2s.
  await expect(note).toHaveCount(0, { timeout: 3500 });
  await expect(live).toHaveText("");
});
