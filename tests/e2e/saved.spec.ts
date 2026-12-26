import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { beginReview, loginAndWaitHome, mockLoggedInBackend } from "./helpers";

// "Lưu từ": nút ★ ở mặt sau thẻ ôn (vocab, kanji) + trang /da-luu. Chỉ localStorage theo tài khoản.

const USER_ID = "00000000-0000-4000-8000-000000000001";
const KEY = `nihongo:saved:${USER_ID}`;
const SHOTS = process.env.SAVED_SHOTS;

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
// Thẻ đến hạn: vocab:1 (学生); thẻ mới: kanji:学 (HỌC).
const queue: Queue = { ...sample, new_candidates: sample.new_candidates.filter((c) => c.card.id === "kanji:学") };

const entry = (id: string, kind: "vocab" | "kanji", text: string, t: number, extra: object = {}) => ({
  id,
  kind,
  text,
  reading: kind === "vocab" ? "よみ" : "ガク、まな(ぶ)",
  hanViet: kind === "kanji" ? "HỌC" : null,
  meaning: `nghĩa ${text}`,
  level: "N5",
  savedAt: t,
  ...extra,
});

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()?.width}.png`, fullPage: true });
}
async function axe(page: Page) {
  await page.waitForTimeout(1300);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
}
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const stored = (page: Page) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null") as { id: string; kind: string }[] | null, KEY);

async function seed(page: Page, items: unknown[] | null) {
  await mockLoggedInBackend(page);
  await loginAndWaitHome(page);
  if (items) await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(items)] as const);
}

async function openReview(page: Page) {
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/rpc/get_today_queue", (r) => r.fulfill({ json: queue }));
  await page.route("**/rest/v1/rpc/submit_reviews", (r) => {
    const body = JSON.parse(r.request().postData() ?? "{}") as { p_reviews: { review_id: string }[] };
    return r.fulfill({ json: body.p_reviews.map((x) => ({ review_id: x.review_id, status: "accepted" })) });
  });
  await loginAndWaitHome(page);
  await page.getByRole("link", { name: "Bắt đầu ôn" }).click();
  await expect(page).toHaveURL(/\/on-tap$/);
  await beginReview(page);
}
const flip = async (page: Page) => {
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: /^Nhớ/ })).toBeVisible();
  await page.waitForTimeout(400);
};
const saveBtn = (page: Page) => page.getByTestId("save-card");

test.describe("Lưu từ", () => {
  test("lưu thẻ vocab rồi kanji khi ôn, hiện ở /da-luu, bỏ lưu được", async ({ page }) => {
    await openReview(page);
    await flip(page);
    await expect(saveBtn(page)).toHaveAttribute("aria-pressed", "false");
    await expect(saveBtn(page)).toHaveAccessibleName(/^Lưu từ \S/);
    await saveBtn(page).click();
    await expect(saveBtn(page)).toHaveAttribute("aria-pressed", "true");
    await expect(saveBtn(page)).toHaveAccessibleName(/^Lưu từ \S/);
    expect((await stored(page))?.map((i) => i.id)).toEqual(["vocab:1"]);

    // Chấm thẻ rồi tới thẻ kanji.
    await page.keyboard.press("3");
    await expect(page.getByText("2 / 2")).toBeVisible();
    await flip(page);
    await expect(saveBtn(page)).toHaveAttribute("aria-pressed", "false"); // thẻ khác, chưa lưu
    await saveBtn(page).click();
    expect((await stored(page))?.map((i) => i.id).sort()).toEqual(["kanji:学", "vocab:1"]);

    await page.goto("/da-luu");
    await expect(page.getByRole("heading", { level: 1, name: "Từ đã lưu" })).toBeVisible();
    const v = page.locator('[data-saved-id="vocab:1"]');
    await expect(v).toContainText("学生");
    await expect(v).toContainText("がくせい");
    await expect(v).toContainText("sinh viên");
    await expect(v).toContainText("N5");
    const k = page.locator('[data-saved-id="kanji:学"]');
    await expect(k).toContainText("HỌC");
    await expect(k).toContainText("ガク");
    await expect(page.getByTestId("saved-count")).toHaveText("2 mục");

    // Mới nhất trước: kanji đứng trước vocab.
    const order = await page.locator("[data-saved-id]").evaluateAll((els) => els.map((e) => e.getAttribute("data-saved-id")));
    expect(order).toEqual(["kanji:学", "vocab:1"]);

    await page.getByRole("button", { name: "Bỏ lưu 学生" }).click();
    await expect(page.locator('[data-saved-id="vocab:1"]')).toHaveCount(0);
    expect((await stored(page))?.map((i) => i.id)).toEqual(["kanji:学"]);
    await page.getByRole("button", { name: "Bỏ lưu 学" }).click();
    await expect(page.getByTestId("saved-empty")).toBeVisible();
  });

  test("bấm lưu không làm lệch hàng nút chấm", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openReview(page);
    await flip(page);
    const bar = page.getByRole("button", { name: /^Nhớ/ });
    const before = await bar.boundingBox();
    const sb = await saveBtn(page).boundingBox();
    expect(sb!.height).toBeGreaterThanOrEqual(44);
    expect(sb!.width).toBeGreaterThanOrEqual(44);
    await saveBtn(page).click();
    await expect(saveBtn(page)).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(300);
    const after = await bar.boundingBox();
    expect(Math.abs(after!.y - before!.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(after!.x - before!.x)).toBeLessThanOrEqual(1);
    await shot(page, "review-back-saved");
  });

  test("thẻ ôn mặt sau 1280px: axe sạch, có ảnh", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openReview(page);
    await flip(page);
    await saveBtn(page).click();
    await expect(saveBtn(page)).toHaveAttribute("aria-pressed", "true");
    await axe(page);
    await shot(page, "review-back-saved");
  });

  test("lọc Tất cả / Từ vựng / Kanji", async ({ page }) => {
    await seed(page, [entry("vocab:1", "vocab", "学生", 1), entry("vocab:2", "vocab", "本", 2), entry("kanji:日", "kanji", "日", 3)]);
    await page.goto("/da-luu");
    await expect(page.getByTestId("saved-count")).toHaveText("3 mục");
    const chip = (name: string) => page.locator("label", { hasText: new RegExp(`^${name}$`) });
    await chip("Kanji").click();
    await expect(page.getByTestId("saved-count")).toHaveText("1 mục");
    await expect(page.locator("[data-saved-id]")).toHaveCount(1);
    await expect(page.locator('[data-saved-id="kanji:日"]')).toBeVisible();
    await chip("Từ vựng").click();
    await expect(page.getByTestId("saved-count")).toHaveText("2 mục");
    await chip("Tất cả").click();
    await expect(page.getByTestId("saved-count")).toHaveText("3 mục");
  });

  test("dữ liệu hỏng: bỏ mục hỏng, trang vẫn dùng được", async ({ page }) => {
    await seed(page, [entry("vocab:1", "vocab", "学生", 1), null, { id: 5 }, { id: "x", kind: "grammar", text: "t", savedAt: 1 }]);
    await page.goto("/da-luu");
    await expect(page.locator("[data-saved-id]")).toHaveCount(1);
  });

  test("trạng thái trống: giải thích cách lưu và lối tới /on-tap", async ({ page }) => {
    await seed(page, null);
    await page.goto("/da-luu");
    const empty = page.getByTestId("saved-empty");
    await expect(empty).toContainText("Chưa lưu từ nào");
    await expect(empty).toContainText("bấm ★ Lưu từ");
    await expect(empty.getByRole("link", { name: "Đi ôn thẻ" })).toHaveAttribute("href", "/on-tap");
  });

  test("/hoc có ô Đã lưu dẫn tới /da-luu", async ({ page }) => {
    await seed(page, null);
    await page.goto("/hoc");
    const tile = page.locator('a[data-skill="da-luu"]');
    await expect(tile).toContainText("Đã lưu");
    await tile.click();
    await expect(page).toHaveURL(/\/da-luu$/);
  });

  test("đăng xuất xóa khóa từ đã lưu của người đó", async ({ page }) => {
    await seed(page, [entry("vocab:1", "vocab", "学生", 1)]);
    await page.goto("/cai-dat");
    expect(await stored(page)).not.toBeNull();
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page).toHaveURL(/\/dang-nhap$/);
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
  });

  test("chính sách riêng tư nêu việc lưu từ trên thiết bị", async ({ page }) => {
    await page.goto("/chinh-sach-rieng-tu");
    await expect(page.getByText(/Danh sách từ và kanji bạn đã lưu/)).toBeVisible();
  });

  test.describe("câu ví dụ từ vựng", () => {
    const items = () => [entry("vocab:1", "vocab", "学生", 1), entry("kanji:日", "kanji", "日", 2)];
    const ROW = { card_id: "vocab:1", example_ja: "私[わたし]は 学生[がくせい]です。", example_vi: "Tôi là sinh viên." };

    test("mục vocab hiện câu ví dụ (ruby, dịch, phát âm); kanji không có", async ({ page }) => {
      // Máy CI không có giọng tiếng Nhật: nút phát âm chỉ hiện khi có giọng ja.
      await page.addInitScript(() => {
        class FakeUtterance {
          lang = "";
          rate = 1;
          voice: unknown = null;
          onend?: () => void;
          constructor(public text: string) {}
        }
        Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: FakeUtterance });
        Object.defineProperty(window, "speechSynthesis", {
          configurable: true,
          value: {
            getVoices: () => [{ name: "Fake", lang: "ja-JP", localService: true, default: false, voiceURI: "Fake" }],
            speak: (u: { onend?: () => void }) => setTimeout(() => u.onend?.(), 50),
            cancel: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
          },
        });
      });
      let ids = "";
      await page.route("**/rest/v1/vocab_details**", (r) => {
        ids = new URL(r.request().url()).searchParams.get("card_id") ?? "";
        return r.fulfill({ json: [ROW] });
      });
      await seed(page, items());
      await page.goto("/da-luu");
      const ex = page.locator('[data-saved-id="vocab:1"]').getByTestId("saved-example");
      await expect(ex).toBeVisible();
      await expect(ex.locator("ruby")).toHaveCount(2);
      await expect(ex).toContainText("Tôi là sinh viên.");
      await expect(ex.locator("button")).toHaveCount(1);
      await expect(page.locator('[data-saved-id="kanji:日"]').getByTestId("saved-example")).toHaveCount(0);
      expect(ids).toContain("vocab:1");
      expect(ids).not.toContain("kanji");
      await page.setViewportSize({ width: 1280, height: 900 });
      await shot(page, "da-luu-example");
      await page.setViewportSize({ width: 375, height: 812 });
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await shot(page, "da-luu-example");
    });

    test("lỗi tải vocab_details: danh sách vẫn hiện, không có câu", async ({ page }) => {
      await page.route("**/rest/v1/vocab_details**", (r) => r.abort("failed"));
      await seed(page, items());
      await page.goto("/da-luu");
      await expect(page.getByTestId("saved-count")).toHaveText("2 mục");
      await page.waitForTimeout(800);
      await expect(page.getByTestId("saved-example")).toHaveCount(0);
      await expect(page.locator("main [role=alert]")).toHaveCount(0);
    });
  });

  for (const [w, h] of [
    [375, 812],
    [1280, 900],
  ] as const) {
    test(`${w}px: /da-luu có dữ liệu và trống đều axe sạch, không tràn ngang, vùng bấm đủ lớn`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await seed(page, [
        entry("vocab:1", "vocab", "学生", 1),
        entry("vocab:2", "vocab", "お誕生日おめでとうございます", 2, { meaning: "chúc mừng sinh nhật, một cụm rất dài để thử xuống dòng" }),
        entry("kanji:日", "kanji", "日", 3),
        entry("kanji:学", "kanji", "学", 4, { level: null }),
      ]);
      await page.goto("/da-luu");
      await expect(page.getByTestId("saved-count")).toHaveText("4 mục");
      await axe(page);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("main button:not(:disabled), main a[href], main label")]
          .map((el) => ({ el, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.width > 1 && r.height > 1 && (r.width < 44 || r.height < 44))
          .map(({ el, r }) => `${el.textContent?.trim().slice(0, 20)} ${Math.round(r.width)}x${Math.round(r.height)}`),
      );
      expect(small).toEqual([]);
      await shot(page, "da-luu");

      await page.evaluate((k) => localStorage.removeItem(k), KEY);
      await page.goto("/da-luu");
      await expect(page.getByTestId("saved-empty")).toBeVisible();
      await axe(page);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await shot(page, "da-luu-empty");
    });
  }
});
