import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

// Lộ trình theo bài (/lo-trinh): N5 có 65 từ → 3 bài; 9 kanji, 6 ngữ pháp chia đều. N4 chưa có thẻ.
// Bài 1: từ 1..22, kanji 1..3, ngữ pháp 1..2 (27 mục). Bài 2: từ 23..44, kanji 4..6, ngữ pháp 3..4.
// Đã học: toàn bộ bài 1 + từ 23..30 → bài 1 xong, bài 2 còn 8/27 (30%).

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const cards = [
  ...range(65).map((i) => ({ id: `vocab:${i}`, kind: "vocab", level: "N5", sort_order: i })),
  ...range(9).map((i) => ({ id: `kanji:${i}`, kind: "kanji", level: "N5", sort_order: i })),
  ...range(6).map((i) => ({ id: `grammar:${i}`, kind: "grammar", level: "N5", sort_order: i })),
  { id: "kana:hira:a", kind: "kana", level: null, sort_order: 0 },
];
const WORDS = [..."日月火水木金土山川田人大小中上下"];
const vocabRows = range(65).map((i) => ({ card_id: `vocab:${i}`, word: `${WORDS[i % WORDS.length]}${i}`, reading: `よみ${i}`, meaning_vi: `nghĩa từ ${i}` }));
const kanjiRows = range(9).map((i) => ({ card_id: `kanji:${i}`, kanji: `漢${i}`, han_viet_main: `âm${i}`, meaning_vi: `ý ${i}` }));
const grammarRows = range(6).map((i) => ({ card_id: `grammar:${i}`, point_id: `n5-gp-${i}`, title: `〜です${i}`, meaning_vi: `mẫu ${i}` }));
const learnedIds = [...range(22).map((i) => `vocab:${i}`), ...[1, 2, 3].map((i) => `kanji:${i}`), ...[1, 2].map((i) => `grammar:${i}`), ...range(30).slice(22).map((i) => `vocab:${i}`)];
const states = learnedIds.map((card_id) => ({ card_id }));

const SHOTS = process.env.LESSONS_SHOTS;
async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

async function setup(page: Page, opts: { empty?: boolean } = {}) {
  const fail = { n: 0 }; // số lần card_states tiếp theo bị cắt; đặt sau khi đăng nhập xong

  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/cards**", (r) => r.fulfill({ json: opts.empty ? [] : cards }));
  await page.route("**/rest/v1/card_states**", (r) => {
    if (fail.n > 0) {
      fail.n--;
      return r.abort("failed");
    }
    return r.fulfill({ json: states });
  });
  await page.route("**/rest/v1/vocab_details**", (r) => r.fulfill({ json: vocabRows }));
  await page.route("**/rest/v1/kanji_details**", (r) => r.fulfill({ json: kanjiRows }));
  await page.route("**/rest/v1/grammar_details**", (r) => r.fulfill({ json: grammarRows }));
  await loginAndWaitHome(page);
  return fail;
}

const open = async (page: Page, path = "/lo-trinh") => {
  await page.goto(path);
  await expect(page.locator("main h1").first()).toBeVisible({ timeout: 15_000 });
};
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const axe = async (page: Page) => {
  await page.waitForTimeout(1300);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};

for (const [w, h] of [
  [375, 812],
  [1280, 800],
] as const) {
  test.describe(`${w}px`, () => {
    test.use({ viewport: { width: w, height: h } });

    test("danh sách bài: %, số mục, dấu Xong, Tiếp tục trỏ bài 2; axe sạch, không tràn ngang", async ({ page }) => {
      await setup(page);
      await open(page);
      await expect(page.getByRole("heading", { level: 1, name: "Lộ trình" })).toBeVisible();
      const tiles = page.locator("[data-lesson]");
      await expect(tiles).toHaveCount(3);
      const b1 = page.locator('[data-lesson="n5-1"]');
      await expect(b1).toHaveAttribute("data-complete", "true");
      await expect(b1).toContainText("27/27 mục");
      await expect(b1).toContainText("Xong");
      await expect(b1).toContainText("100% đã học");
      const b2 = page.locator('[data-lesson="n5-2"]');
      await expect(b2).toContainText("8/27 mục");
      await expect(b2).toContainText("30% đã học");
      await expect(page.locator('[data-lesson="n5-3"]')).toContainText("0/");
      const cont = page.getByTestId("lesson-continue");
      await expect(cont).toContainText("Tiếp tục: Bài 2");
      await expect(cont.getByRole("link", { name: "Vào Bài 2" })).toHaveAttribute("href", "/lo-trinh/n5/2");
      await expect(page.getByRole("tab", { name: /N5/ })).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("tab", { name: /N4/ })).toContainText("Sắp có");
      await shot(page, `list-${w}`);
      await axe(page);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });

    test("trang bài: ba nhóm, trạng thái bằng chữ, link ngữ pháp, bài trước/sau; axe sạch, không tràn ngang", async ({ page }) => {
      await setup(page);
      await open(page, "/lo-trinh/n5/2");
      await expect(page.getByRole("heading", { level: 1, name: "N5 · Bài 2" })).toBeVisible();
      await expect(page.getByTestId("lesson-progress")).toContainText("8/27 mục đã học (30%)");
      await expect(page.locator("[data-group]")).toHaveCount(3);
      const vocab = page.locator('[data-group="Từ vựng"] [data-item]');
      await expect(vocab).toHaveCount(22);
      await expect(page.locator('[data-item="vocab:23"]')).toContainText("Đã học");
      await expect(page.locator('[data-item="vocab:23"]')).toContainText("nghĩa từ 23");
      await expect(page.locator('[data-item="vocab:44"]')).toContainText("Chưa học");
      await expect(page.locator('[data-item="vocab:22"]')).toHaveCount(0); // thuộc bài 1
      const k = page.locator('[data-item="kanji:4"]');
      await expect(k.locator("span.uppercase")).toHaveText("âm4");
      await expect(k.locator('[lang="ja"]')).toHaveText("漢4");
      const g = page.locator('[data-item="grammar:3"] a');
      await expect(g).toHaveAttribute("href", "/ngu-phap/n5-gp-3");
      await expect(page.getByRole("link", { name: /Luyện bài này/ })).toHaveAttribute("href", "/luyen-tu?bai=n5-2");
      await expect(page.getByRole("link", { name: /Bài trước/ })).toHaveAttribute("href", "/lo-trinh/n5/1");
      await expect(page.getByRole("link", { name: /Bài sau/ })).toHaveAttribute("href", "/lo-trinh/n5/3");
      await shot(page, `detail-${w}`);
      await axe(page);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });
  });
}

test.describe("lỗi và trường hợp biên", () => {
  test("bài không tồn tại: 'Không có bài này' + link về", async ({ page }) => {
    await setup(page);
    for (const path of ["/lo-trinh/n5/99", "/lo-trinh/n3/1", "/lo-trinh/n5/abc", "/lo-trinh/n4/1"]) {
      await open(page, path);
      await expect(page.getByRole("heading", { level: 1, name: "Không có bài này" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Về lộ trình" })).toHaveAttribute("href", "/lo-trinh");
    }
  });

  test("lỗi mạng: báo lỗi và Thử lại tải được danh sách", async ({ page }) => {
    const fail = await setup(page);
    fail.n = 99; // postgrest-js tự thử lại GET vài lần: cắt đủ lâu cho tới khi bấm Thử lại
    await open(page);
    await expect(page.getByText("Chưa tải được lộ trình")).toBeVisible({ timeout: 20_000 });
    fail.n = 0;
    await page.getByRole("button", { name: "Thử lại" }).click();
    await expect(page.locator("[data-lesson]")).toHaveCount(3);
  });

  test("lỗi mạng ở trang bài: Thử lại", async ({ page }) => {
    const fail = await setup(page);
    fail.n = 99; // postgrest-js tự thử lại GET vài lần: cắt đủ lâu cho tới khi bấm Thử lại
    await open(page, "/lo-trinh/n5/1");
    await expect(page.getByText("Chưa tải được bài này")).toBeVisible({ timeout: 20_000 });
    fail.n = 0;
    await page.getByRole("button", { name: "Thử lại" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "N5 · Bài 1" })).toBeVisible();
  });

  test("chưa có nội dung: trạng thái rỗng", async ({ page }) => {
    await setup(page, { empty: true });
    await open(page);
    await expect(page.getByText("Lộ trình đang được soạn")).toBeVisible();
    await expect(page.locator("[data-lesson]")).toHaveCount(0);
  });

  test("chọn tab N4 (chưa có bài) hiện 'sắp có'", async ({ page }) => {
    await setup(page);
    await open(page);
    await page.getByRole("tab", { name: /N4/ }).click();
    await expect(page.getByText("Lộ trình N4 sắp có")).toBeVisible();
  });

  test("/hoc có ô Lộ trình, thanh nav Học sáng ở /lo-trinh", async ({ page }) => {
    await setup(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/hoc");
    await page.getByRole("link", { name: /Lộ trình/ }).click();
    await expect(page).toHaveURL(/\/lo-trinh$/);
    await expect(page.locator("[data-app-bottom-nav]").getByRole("link", { name: "Học" })).toHaveAttribute("aria-current", "page");
  });
});

test.describe("Luyện bài này (/luyen-tu?bai=)", () => {
  test("lọc nguồn theo bài: chỉ thẻ của bài 2, kanji bài không đủ thì khóa, bỏ lọc trở lại bình thường", async ({ page }) => {
    await setup(page);
    await page.goto("/lo-trinh/n5/2");
    await page.getByRole("link", { name: /Luyện bài này/ }).click();
    await expect(page).toHaveURL(/\/luyen-tu\?bai=n5-2$/);
    await expect(page.getByTestId("lesson-filter")).toContainText("Đang luyện: N5 · Bài 2");
    await expect(page.getByRole("group", { name: "Cấp độ" })).toHaveCount(0);
    await page.getByRole("button", { name: "Chơi Ghép thẻ" }).click();
    await expect(page.getByTestId("match-game")).toBeVisible();
    const pairs = await page.evaluate(() => [...new Set([...document.querySelectorAll("[data-tile]")].map((e) => e.getAttribute("data-tile")!))]);
    expect(pairs).toHaveLength(6);
    for (const id of pairs) {
      const n = Number(id.split(":")[1]);
      expect(id.startsWith("vocab:") && n >= 23 && n <= 44, id).toBe(true);
    }
    await page.getByRole("button", { name: "Thoát" }).click();
    // Kanji của bài: 3 chữ < 6, Ghép thẻ khóa; Phản xạ cần 4 nên cũng khóa.
    await page.getByLabel("Kanji").check({ force: true });
    await expect(page.getByTestId("game-locked")).toHaveCount(2);
    await expect(page.getByTestId("game-locked").first()).toContainText("Bài này chưa có đủ");
    await page.getByRole("link", { name: "Bỏ lọc" }).click();
    await expect(page).toHaveURL(/\/luyen-tu$/);
    await expect(page.getByTestId("lesson-filter")).toHaveCount(0);
    await expect(page.getByRole("group", { name: "Cấp độ" })).toBeVisible();
  });

  test("kỷ lục tách theo bài: kỷ lục toàn cấp không hiện ở bài, kỷ lục bài không lẫn vào toàn cấp", async ({ page }) => {
    await setup(page);
    await page.goto("/luyen-tu");
    await expect(page.locator('[data-game="reflex"]')).toBeVisible({ timeout: 15_000 });
    // Id người dùng suy từ khóa onboarded của phiên giả.
    const uid = await page.evaluate(() => Object.keys(localStorage).find((x) => x.startsWith("nihongo:onboarded:"))?.slice("nihongo:onboarded:".length) ?? "");
    expect(uid).not.toBe("");
    await page.evaluate((u) => localStorage.setItem(`nihongo:games:${u}`, JSON.stringify({ match: {}, reflex: { "N5:vocab": 9 } })), uid);
    await page.goto("/luyen-tu");
    await expect(page.locator('[data-game="reflex"]')).toContainText("Kỷ lục: 9 điểm", { timeout: 15_000 });
    await page.goto("/luyen-tu?bai=n5-2");
    await expect(page.getByTestId("lesson-filter")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('[data-game="reflex"]')).toContainText("Chưa có kỷ lục");
  });

  test("tham số sai thì bỏ qua, bài không tồn tại thì báo", async ({ page }) => {
    await setup(page);
    await page.goto("/luyen-tu?bai=xyz");
    await expect(page.getByRole("heading", { level: 1, name: "Luyện từ" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("lesson-filter")).toHaveCount(0);
    await expect(page.getByText("Không có bài này, đang dùng toàn bộ từ vựng.")).toBeVisible({ timeout: 15_000 });
    await page.goto("/luyen-tu?bai=n9-999");
    await expect(page.getByText("Không có bài này, đang dùng toàn bộ từ vựng.")).toBeVisible({ timeout: 15_000 });
    await page.goto("/luyen-tu?bai=n5-9");
    await expect(page.getByText("Không có bài này, đang dùng toàn bộ từ vựng.")).toBeVisible({ timeout: 15_000 });
  });
});

test("máy tính: thanh bên có Lộ trình (sáng khi mở) và Tất cả bài học (thanh bên cuộn được)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await setup(page);
  await open(page);
  const side = page.getByRole("navigation").first();
  const route = side.getByRole("link", { name: /Lộ trình/ });
  await expect(route).toHaveAttribute("aria-current", "page");
  await expect(side.getByRole("link", { name: /Tất cả bài học/ })).toBeVisible();
  await side.getByRole("link", { name: /Cài đặt/ }).scrollIntoViewIfNeeded();
  await expect(side.getByRole("link", { name: /Cài đặt/ })).toBeInViewport();
  await shot(page, "sidebar-1280x720");
  await side.getByRole("link", { name: /Tất cả bài học/ }).click();
  await expect(page).toHaveURL(/\/hoc$/);
  await expect(page.getByRole("navigation").first().getByRole("link", { name: /Tất cả bài học/ })).toHaveAttribute("aria-current", "page");
});
