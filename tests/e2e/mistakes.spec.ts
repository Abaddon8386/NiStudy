import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

const USER_ID = "00000000-0000-4000-8000-000000000001";
const KEY = `nihongo:mistakes:${USER_ID}`;
const SHOTS = process.env.GROUP_C_SHOTS; // thư mục lưu ảnh khi cần xem bằng mắt

interface Seed {
  id: string;
  stemKind?: "ja" | "vi" | "ruby" | "cloze";
  wrongCount?: number;
  context?: string | null;
  fill?: string;
}
const item = (s: Seed, i: number) => ({
  id: s.id,
  source: "quiz",
  instruction: "Từ này nghĩa là gì?",
  stem: s.stemKind === "cloze" ? "わたし＿＿がくせいです。" : s.stemKind === "ruby" ? "私[わたし]は学生[がくせい]です。" : s.stemKind === "vi" ? "học sinh" : "日本",
  stemKind: s.stemKind ?? "ja",
  stemNote: s.stemKind === "ja" || !s.stemKind ? "にほん" : null,
  context: s.context ?? null,
  options: [`Sai-${i}-a`, `Đúng-${i}`, `Sai-${i}-b`, `Sai-${i}-c`],
  optionsLang: "vi",
  correct: 1,
  explain: "Giải thích mẫu.",
  translation: null,
  ...(s.fill !== undefined ? { fill: s.fill } : {}),
  href: "/trac-nghiem",
  hrefLabel: "Làm trắc nghiệm",
  wrongAt: 1_000 + i,
  reviewedAt: null,
  wrongCount: s.wrongCount ?? 1,
  streak: 0,
});

async function open(page: Page, seeds: Seed[], path = "/on-loi-sai") {
  await mockLoggedInBackend(page);
  await loginAndWaitHome(page);
  await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(seeds.map(item))] as const);
  await page.goto(path);
}
const stored = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null") as { id: string; streak: number; wrongCount: number }[] | null, KEY);
const right = (page: Page) => page.getByTestId("choice-option").filter({ hasText: /^Đúng/ }).click();
const wrong = (page: Page) => page.getByTestId("choice-option").filter({ hasText: /^Sai/ }).first().click();
const nextBtn = (page: Page) => page.getByRole("button", { name: /^(Câu tiếp|Xem kết quả)/ });

async function axe(page: Page) {
  await page.waitForTimeout(500);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
}
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()?.width}.png`, fullPage: true });
}

test.describe("Ôn lại câu sai", () => {
  test("đúng 2 lần liên tiếp thì gỡ; tổng kết nêu số câu đã gỡ; danh sách sạch thì xóa khóa", async ({ page }) => {
    await open(page, [{ id: "a" }, { id: "b" }]);
    await expect(page.getByText("1 / 2")).toBeVisible();
    await right(page);
    await expect(page.getByTestId("choice-feedback")).toContainText("Đúng");
    await nextBtn(page).click();
    await right(page);
    await nextBtn(page).click();
    await expect(page.getByTestId("mistakes-summary")).toHaveText("Đã gỡ 0 câu khỏi danh sách");
    expect((await stored(page))?.map((m) => m.streak)).toEqual([1, 1]);

    await page.getByRole("button", { name: "Ôn tiếp" }).click();
    await right(page);
    await nextBtn(page).click();
    await right(page);
    await nextBtn(page).click();
    await expect(page.getByTestId("mistakes-summary")).toHaveText("Đã gỡ 2 câu khỏi danh sách");
    await expect(page.getByText("Danh sách đã sạch.")).toBeVisible();
    expect(await stored(page)).toBeNull();
    await expect(page.getByRole("link", { name: "Về Kiểm tra" })).toHaveAttribute("href", "/trac-nghiem");
  });

  test("trả lời sai khi ôn: báo đáp án đúng, đặt lại chuỗi, tăng số lần sai, kèm liên kết về bài", async ({ page }) => {
    await open(page, [{ id: "a" }]);
    await wrong(page);
    await expect(page.getByTestId("choice-feedback")).toContainText("Sai. Đáp án đúng: Đúng-0");
    await expect(page.getByRole("link", { name: "Làm trắc nghiệm" })).toHaveAttribute("href", "/trac-nghiem");
    await expect(page.getByText("Giải thích mẫu.")).toBeVisible();
    const s = await stored(page);
    expect(s?.[0]).toMatchObject({ id: "a", streak: 0, wrongCount: 2 });
  });

  test("tối đa 10 câu mỗi lượt, ưu tiên câu sai nhiều; phím 1 đến 4 và Enter dùng được", async ({ page }) => {
    const seeds: Seed[] = Array.from({ length: 14 }, (_, i) => ({ id: `m${i}`, wrongCount: i === 13 ? 5 : 1 }));
    await open(page, seeds);
    await expect(page.getByText("1 / 10")).toBeVisible();
    await expect(page.getByTestId("choice-option").first()).toContainText("Sai-13-a"); // m13 sai nhiều nhất, lên đầu
    await page.keyboard.press("2"); // đáp án đúng ở vị trí 2
    await expect(page.getByTestId("choice-feedback")).toContainText("Đúng");
    await page.keyboard.press("Enter");
    await expect(page.getByText("2 / 10")).toBeVisible();
  });

  test("hiện đủ 4 kiểu đề (chữ Nhật, tiếng Việt, ruby có đoạn đọc, chỗ trống)", async ({ page }) => {
    await open(page, [
      { id: "k1", stemKind: "ja" },
      { id: "k2", stemKind: "vi" },
      { id: "k3", stemKind: "ruby", context: "私[わたし]は学生[がくせい]です。" },
      { id: "k4", stemKind: "cloze" },
    ]);
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      seen.push(await page.getByRole("group", { name: /^Câu \d trên 4$/ }).innerText());
      if (await page.getByTestId("mistake-context").count()) await expect(page.getByTestId("mistake-context").locator("rt").first()).toBeVisible();
      await right(page);
      await nextBtn(page).click();
    }
    expect(seen.join("|")).toContain("日本");
    expect(seen.join("|")).toContain("học sinh");
    expect(seen.join("|")).toContain("わたし");
  });

  test("câu điền chỗ trống: có fill thì sau khi trả lời hiện từ đã điền (furigana); bản ghi cũ không fill vẫn chạy", async ({ page }) => {
    await open(page, [
      { id: "c1", stemKind: "cloze", fill: "学生[がくせい]", wrongCount: 2 },
      { id: "c2", stemKind: "cloze" },
    ]);
    const mark = page.locator(".ui-mark");
    await expect(mark).toHaveCount(0);
    await right(page);
    await expect(mark).toContainText("学生");
    await expect(mark.locator("rt")).toContainText("がくせい");
    await nextBtn(page).click();
    await right(page);
    await expect(page.getByTestId("choice-feedback")).toContainText("Đúng");
    await expect(mark).toHaveCount(0);
  });

  test("danh sách rỗng: EmptyState có lối về Kiểm tra", async ({ page }) => {
    await open(page, []);
    await expect(page.getByTestId("mistakes-empty")).toContainText("Chưa có câu sai nào để ôn");
    await expect(page.getByRole("link", { name: "Về Kiểm tra" })).toHaveAttribute("href", "/trac-nghiem");
  });

  test("menu trắc nghiệm: có lối vào khi N>0, ẩn khi 0", async ({ page }) => {
    await page.route("**/rest/v1/card_states**", (r) => r.fulfill({ json: [] }));
    await page.route("**/rest/v1/cards**", (r) => r.fulfill({ json: [] }));
    await page.route("**/rest/v1/vocab_details**", (r) => r.fulfill({ json: [] }));
    await page.route("**/rest/v1/kanji_details**", (r) => r.fulfill({ json: [] }));
    await open(page, [{ id: "a" }, { id: "b" }, { id: "c" }], "/trac-nghiem");
    await expect(page.getByTestId("mistakes-entry")).toContainText("Ôn lại 3 câu sai");
    await page.getByTestId("mistakes-entry").click();
    await expect(page).toHaveURL(/\/on-loi-sai$/);
  });

  test("đăng xuất xóa khóa câu sai của người đó", async ({ page }) => {
    await open(page, [{ id: "a" }], "/cai-dat");
    expect(await stored(page)).not.toBeNull();
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page).toHaveURL(/\/dang-nhap$/);
    expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull();
  });

  test("chính sách riêng tư nêu việc lưu câu sai trên thiết bị", async ({ page }) => {
    await page.goto("/chinh-sach-rieng-tu");
    await expect(page.getByText(/Các câu bạn trả lời sai/)).toBeVisible();
  });

  for (const [w, h] of [
    [375, 812],
    [1440, 900],
  ] as const) {
    test(`${w}px: câu hỏi, tổng kết, danh sách rỗng đều axe sạch, không tràn ngang, vùng bấm đủ lớn`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page, [{ id: "a", stemKind: "cloze" }, { id: "b" }]);
      await expect(page.getByText("1 / 2")).toBeVisible();
      await axe(page);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await shot(page, "mistakes-question");
      await wrong(page);
      await expect(page.getByTestId("choice-feedback")).toContainText("Sai");
      for (const o of await page.getByTestId("choice-option").all()) expect((await o.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      expect((await nextBtn(page).boundingBox())?.height).toBeGreaterThanOrEqual(44);
      await axe(page);
      await shot(page, "mistakes-answered");
      await nextBtn(page).click();
      await right(page);
      await nextBtn(page).click();
      await expect(page.getByTestId("mistakes-summary")).toBeVisible();
      await axe(page);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await shot(page, "mistakes-summary");

      await page.evaluate((k) => localStorage.removeItem(k), KEY);
      await page.goto("/on-loi-sai");
      await expect(page.getByTestId("mistakes-empty")).toBeVisible();
      await axe(page);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await shot(page, "mistakes-empty");
    });
  }
});
