import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

// Thống kê (/thong-ke): sẵn sàng N5/N4, lịch ôn 12 tuần, thẻ hay quên, điểm kiểm tra. Dữ liệu Supabase giả.
// Ngày giả: Thứ năm 17/12/2026 (ngày học 2026-12-17), tuần hiện tại bắt đầu Thứ hai 14/12.

const USER = "00000000-0000-4000-8000-000000000001";
const TODAY = new Date("2026-12-17T10:00:00");

const ids = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}:${i + 1}`);
const cards = [
  ...ids("kanji", 4).map((id) => ({ id, kind: "kanji", level: "N5" })),
  ...ids("vocab", 6).map((id) => ({ id, kind: "vocab", level: "N5" })),
  ...ids("grammar", 2).map((id) => ({ id, kind: "grammar", level: "N5" })),
  ...["vocab:n1", "vocab:n2"].map((id) => ({ id, kind: "vocab", level: "N4" })),
  ...["kana:a", "kana:i", "kana:u"].map((id) => ({ id, kind: "kana", level: null })),
];
const st = (card_id: string, state: number, scheduled_days: number, lapses: number) => ({ card_id, state, scheduled_days, lapses });
const states = [
  st("kanji:1", 2, 30, 0),
  st("kanji:2", 1, 3, 4),
  st("vocab:1", 2, 25, 0),
  st("vocab:2", 2, 21, 3),
  st("vocab:3", 2, 10, 5),
  st("grammar:1", 2, 40, 0),
  st("kana:a", 2, 30, 0),
  st("vocab:n1", 1, 2, 0),
  st("vocab:ghost", 2, 99, 9), // thẻ không còn published: không được tính
];
const vocabRows = ids("vocab", 6).map((id, i) => ({ card_id: id, word: `語${i + 1}`, reading: `ご${i + 1}`, meaning_vi: `nghĩa từ ${i + 1}` }));
const kanjiRows = ids("kanji", 4).map((id, i) => ({
  card_id: id,
  kanji: `漢${i + 1}`,
  han_viet_main: `hán${i + 1}`,
  meaning_vi: `nghĩa kanji ${i + 1}`,
  on_readings: ["カン"],
  kun_readings: [],
}));
const logs = [
  ...Array.from({ length: 23 }, (_, i) => ({ study_date: "2026-12-14", review_id: `a${i}` })),
  ...Array.from({ length: 6 }, (_, i) => ({ study_date: "2026-12-16", review_id: `b${i}` })),
  { study_date: "2026-12-17", review_id: "c0" },
  { study_date: "2026-09-30", review_id: "d0" },
  { study_date: "2026-09-30", review_id: "d1" },
];
const quizzes = [
  { study_date: "2026-12-16", correct: 8, finished_at: "2026-12-16T09:00:00Z" },
  { study_date: "2026-12-10", correct: 5, finished_at: "2026-12-10T09:00:00Z" },
];
const mockHistory = [
  { level: "N5", seed: "s1", startedAt: 1, finishedAt: new Date(2026, 11, 15, 9).getTime(), answers: {}, plays: {}, correct: 30, total: 40, timedOut: false, sections: [] },
  { level: "N4", seed: "s2", startedAt: 1, finishedAt: new Date(2026, 11, 8, 9).getTime(), answers: {}, plays: {}, correct: 20, total: 40, timedOut: false, sections: [] },
];

interface Opts {
  empty?: boolean;
  failFirst?: boolean;
  history?: boolean;
}

async function setup(page: Page, opts: Opts = {}) {
  const urls: string[] = [];
  let failing = opts.failFirst ?? false;
  await page.clock.setFixedTime(TODAY);
  await mockLoggedInBackend(page);
  const table = (name: string, rows: unknown[]) =>
    page.route(`**/rest/v1/${name}**`, (r) => {
      urls.push(r.request().url());
      if (failing && name === "card_states") return r.abort("failed");
      return r.fulfill({ json: opts.empty ? [] : rows });
    });
  await table("cards", cards);
  await table("card_states", states);
  await table("review_logs", logs);
  await table("quiz_attempts", quizzes);
  await table("vocab_details", vocabRows);
  await table("kanji_details", kanjiRows);
  await table("grammar_details", []);
  await page.route("**/rest/v1/rpc/get_dashboard", (r) => r.fulfill({ json: null }));
  await loginAndWaitHome(page);
  if (opts.history) {
    await page.evaluate(([u, h]) => localStorage.setItem(`nihongo:mock-test:history:${u}`, JSON.stringify(h)), [USER, mockHistory] as const);
  }
  return { urls, recover: () => (failing = false) };
}

const SHOTS = process.env.STATS_SHOTS;
async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

async function open(page: Page) {
  await page.goto("/thong-ke");
  await expect(page.getByRole("heading", { level: 1, name: "Thống kê" })).toBeVisible({ timeout: 15_000 });
}

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const [w, h] of [
  [375, 812],
  [1280, 800],
] as const) {
  test.describe(`${w}px`, () => {
    test.use({ viewport: { width: w, height: h } });

    test("có dữ liệu: sẵn sàng, lưới 84 ô, thẻ hay quên, điểm; axe sạch, không tràn ngang", async ({ page }) => {
      const { urls } = await setup(page, { history: true });
      await open(page);
      await expect(page.getByTestId("ready-N5")).toBeVisible();

      // Sẵn sàng.
      await expect(page.getByTestId("ready-pct-N5")).toHaveText("33%"); // 4 nhớ chắc / 12 thẻ
      const n5 = page.getByTestId("ready-N5");
      await expect(n5.getByTestId("ready-kanji")).toContainText("1/4 nhớ chắc (25%)");
      await expect(n5.getByTestId("ready-kanji")).toContainText("Đã học 2/4 (50%)");
      await expect(n5.getByTestId("ready-vocab")).toContainText("2/6 nhớ chắc (33%)");
      await expect(n5.getByTestId("ready-vocab")).toContainText("Đã học 3/6 (50%)");
      await expect(n5.getByTestId("ready-grammar")).toContainText("1/2 nhớ chắc (50%)");
      await expect(page.getByTestId("ready-pct-N4")).toHaveText("0%");
      await expect(page.getByTestId("ready-N4").getByTestId("ready-vocab")).toContainText("0/2 nhớ chắc (0%)");
      await expect(page.getByTestId("ready-N4").getByTestId("ready-kanji")).toContainText("Chưa có thẻ");
      await expect(page.getByTestId("ready-kana-card")).toContainText("1/3 nhớ chắc (33%)");

      // Lưới 12 tuần.
      const cellsLoc = page.locator('[data-testid="heat-grid"] .heat-cell');
      await expect(cellsLoc).toHaveCount(84);
      await expect(page.getByTestId("heat-summary")).toContainText("32 lượt ôn trong 4 ngày có học");
      const mon = page.locator('[data-date="2026-12-14"]');
      await expect(mon).toHaveAttribute("aria-label", "Thứ hai 14/12: 23 lượt");
      await expect(mon).toHaveAttribute("data-level", "3");
      await expect(page.locator('[data-date="2026-12-16"]')).toHaveAttribute("data-level", "2");
      await expect(page.locator('[data-date="2026-12-17"]')).toHaveAttribute("data-level", "1");
      await expect(page.locator('[data-date="2026-12-18"]')).toHaveAttribute("aria-label", "Thứ sáu 18/12: chưa tới");
      await expect(page.locator('[data-date="2026-12-15"]')).toHaveAttribute("data-level", "0");
      await expect(page.locator('[data-testid="heat-grid"] .heat-cell').first()).toHaveAttribute("data-date", "2026-09-28");
      await expect(page.locator('[data-date="2026-09-30"]')).toHaveAttribute("data-count", "2");
      await expect(page.locator('[data-testid="heat-grid"] [data-level="4"]')).toHaveCount(0);

      // Thẻ hay quên: sắp theo số lần quên giảm dần, bỏ thẻ không published.
      const items = page.getByTestId("lapsed-item");
      await expect(items).toHaveCount(3);
      await expect(items.nth(0)).toHaveAttribute("data-card-id", "vocab:3");
      await expect(items.nth(0)).toContainText("quên 5 lần");
      await expect(items.nth(0)).toContainText("nghĩa từ 3");
      await expect(items.nth(1)).toHaveAttribute("data-card-id", "kanji:2");
      await expect(items.nth(1)).toContainText("HÁN2");
      await expect(items.nth(2)).toHaveAttribute("data-card-id", "vocab:2");

      // Điểm.
      const quizRows = page.getByTestId("quiz-list").getByTestId("score-row");
      await expect(quizRows).toHaveCount(2);
      await expect(quizRows.nth(0)).toContainText("16/12");
      await expect(quizRows.nth(0)).toContainText("8/10 câu (80%)");
      const mockRows = page.getByTestId("mock-list").getByTestId("score-row");
      await expect(mockRows).toHaveCount(2);
      await expect(mockRows.nth(0)).toContainText("75% (30/40) · đạt mốc 60%");
      await expect(mockRows.nth(1)).toContainText("50% (20/40) · chưa tới mốc 60%");

      // Mọi truy vấn dòng người học đều lọc user_id.
      for (const t of ["card_states", "review_logs", "quiz_attempts"]) {
        const u = urls.filter((x) => x.includes(`/rest/v1/${t}`));
        expect(u.length, t).toBeGreaterThan(0);
        for (const x of u) expect(x, t).toContain(`user_id=eq.${USER}`);
      }
      expect(urls.find((x) => x.includes("/rest/v1/review_logs"))).toContain("study_date=gte.2026-09-28");

      await page.waitForTimeout(1000);
      const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
      expect(await overflow(page)).toBe(0);
      await shot(page, `data-${w}`);
    });

    test("trống: thông điệp cho từng mục, không tràn ngang, axe sạch", async ({ page }) => {
      await setup(page, { empty: true });
      await open(page);
      await expect(page.getByTestId("lapsed-empty")).toHaveText("Chưa có thẻ nào bị quên từ 3 lần trở lên.");
      await expect(page.getByTestId("ready-pct-N5")).toHaveText("0%");
      await expect(page.getByTestId("ready-N5")).toContainText("Chưa có thẻ N5 để tính.");
      await expect(page.getByTestId("heat-summary")).toContainText("0 lượt ôn trong 0 ngày có học");
      await expect(page.locator('[data-testid="heat-grid"] .heat-cell')).toHaveCount(84);
      await expect(page.getByTestId("quiz-empty").getByRole("link", { name: "Làm trắc nghiệm" })).toHaveAttribute("href", "/trac-nghiem");
      await expect(page.getByTestId("mock-empty").getByRole("link", { name: "Thi thử" })).toHaveAttribute("href", "/thi-thu");
      await page.waitForTimeout(1000);
      const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
      expect(await overflow(page)).toBe(0);
      await shot(page, `empty-${w}`);
    });
  });
}

test("lỗi mạng: báo cần kết nối, Thử lại tải được dữ liệu", async ({ page }) => {
  const ctl = await setup(page, { failFirst: true });
  await page.goto("/thong-ke");
  await expect(page.getByText("Thống kê cần kết nối mạng.")).toBeVisible({ timeout: 15_000 });
  ctl.recover();
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByTestId("ready-pct-N5")).toHaveText("33%");
});

test("nút ★ ở thẻ hay quên lưu và bỏ lưu từ (khóa nihongo:saved đã có)", async ({ page }) => {
  await setup(page);
  await open(page);
  const first = page.getByTestId("lapsed-item").first();
  const star = first.getByTestId("lapsed-save");
  await expect(star).toHaveAttribute("aria-pressed", "false");
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "true");
  const saved = await page.evaluate((u) => JSON.parse(localStorage.getItem(`nihongo:saved:${u}`) ?? "[]"), USER);
  expect(saved.map((s: { id: string }) => s.id)).toEqual(["vocab:3"]);
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "false");
});

test("lối vào ở tab Kiểm tra dẫn tới /thong-ke; thanh bên sáng mục Kiểm tra; ô ở /hoc", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await setup(page);
  await page.goto("/trac-nghiem");
  await page.getByTestId("stats-entry").click();
  await expect(page).toHaveURL(/\/thong-ke$/);
  await expect(page.getByRole("heading", { level: 1, name: "Thống kê" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("link", { name: "Kiểm tra", exact: true })).toHaveAttribute("aria-current", "page");
  await page.goto("/hoc");
  await expect(page.locator('main [data-skill="thong-ke"]')).toHaveAttribute("href", "/thong-ke");
});
