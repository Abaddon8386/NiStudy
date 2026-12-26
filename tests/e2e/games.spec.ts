import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

// Luyện từ (/luyen-tu): Ghép thẻ + Phản xạ. Dữ liệu giả: 16 từ N5 (8 đã học), 8 kanji N5 (4 đã học → dùng giáo trình).

const vocabIds = Array.from({ length: 16 }, (_, i) => `vocab:${i}`);
const kanjiIds = Array.from({ length: 8 }, (_, i) => `kanji:${i}`);
const cardRows = [
  ...vocabIds.map((id) => ({ id, kind: "vocab", level: "N5" })),
  ...kanjiIds.map((id) => ({ id, kind: "kanji", level: "N5" })),
];
// 8 từ đầu (đã học) có okurigana, 8 từ sau chỉ kanji; cách đọc kana (đúng định dạng furigana của app).
const WORDS = ["上げる", "熱い", "新しい", "遊ぶ", "食べ物", "大きい", "高い", "早い", ..."日月火水木金土山"];
const KANA = ["あげる", "あつい", "あたらしい", "あそぶ", "たべもの", "おおきい", "たかい", "はやい", ..."あいうえおかきく"];
// Chữ kanji đầu của từ (ruby chỉ bọc phần kanji; okurigana nằm ngoài).
const wordIndex = (word: string) => WORDS.indexOf(word);
// Chữ của đề, bỏ furigana: một từ có okurigana (食べ物) hiện bằng nhiều <ruby>.
const promptWord = (p: Element) => {
  const c = p.cloneNode(true) as Element;
  c.querySelectorAll("rt, rp").forEach((n) => n.remove());
  return c.textContent!.replace(/\s/g, "");
};
const vocabRows = vocabIds.map((id, i) => ({ card_id: id, word: WORDS[i], reading: KANA[i], meaning_vi: `nghĩa ${i}` }));
const kanjiRows = kanjiIds.map((id, i) => ({ card_id: id, kanji: `漢${i}`, han_viet_main: `âm${i}`, meaning_vi: `ý ${i}` }));
const LEARNED = [...vocabIds.slice(0, 8), ...kanjiIds.slice(0, 4)].map((card_id) => ({ card_id }));

const SHOTS = process.env.GAMES_SHOTS;
async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

async function setup(page: Page, opts: { clock?: boolean; learned?: { card_id: string }[]; cards?: typeof cardRows } = {}) {
  if (process.env.GAMES_VP) await page.setViewportSize({ width: Number(process.env.GAMES_VP), height: Number(process.env.GAMES_VP) < 768 ? 812 : 900 });
  if (opts.clock) await page.clock.install();
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/card_states**", (r) => r.fulfill({ json: opts.learned ?? LEARNED }));
  await page.route("**/rest/v1/cards**", (r) => r.fulfill({ json: opts.cards ?? cardRows }));
  await page.route("**/rest/v1/vocab_details**", (r) => r.fulfill({ json: vocabRows }));
  await page.route("**/rest/v1/kanji_details**", (r) => r.fulfill({ json: kanjiRows }));
  await loginAndWaitHome(page);
  await page.goto("/luyen-tu");
  await expect(page.getByRole("heading", { level: 1, name: "Luyện từ" })).toBeVisible({ timeout: 15_000 });
}

async function axe(page: Page) {
  await page.waitForTimeout(1300);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
}

async function assertNoOverflow(page: Page, label: string) {
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  expect(sw, label).toBeLessThanOrEqual(iw);
}

async function assertTapSize(page: Page, label: string) {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("main button:not(:disabled), main a[href]")]
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 1 && r.height > 1 && (r.width < 44 || r.height < 44))
      .map(({ el, r }) => `${el.textContent?.trim().slice(0, 20)} ${Math.round(r.width)}x${Math.round(r.height)}`),
  );
  expect(small, label).toEqual([]);
}

const startMatch = (page: Page) => page.getByRole("button", { name: "Chơi Ghép thẻ" }).click();
const startReflex = (page: Page) => page.getByRole("button", { name: "Chơi Phản xạ" }).click();
const tile = (page: Page, pair: string, side: "jp" | "vi") => page.locator(`[data-tile="${pair}"][data-side="${side}"]`);

async function pairIds(page: Page): Promise<string[]> {
  return page.evaluate(() => [...new Set([...document.querySelectorAll("[data-tile]")].map((e) => e.getAttribute("data-tile")!))]);
}

test.describe("Luyện từ", () => {
  test("lối vào ở /hoc và màn chọn trò (kanji chưa học đủ → dùng giáo trình)", async ({ page }) => {
    await setup(page);
    await page.goto("/hoc");
    await page.getByRole("link", { name: /Luyện từ/ }).click();
    await expect(page).toHaveURL(/\/luyen-tu$/);
    await expect(page.getByRole("button", { name: "Chơi Ghép thẻ" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Chơi Phản xạ" })).toBeVisible();
    await expect(page.getByText("Bạn chưa học đủ từ, dùng từ trong giáo trình.")).toHaveCount(0);
    await page.getByLabel("Kanji").check({ force: true });
    await expect(page.getByText("Bạn chưa học đủ từ, dùng từ trong giáo trình.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Chơi Ghép thẻ" })).toBeVisible();
  });

  test("cấp không đủ từ thì khóa trò", async ({ page }) => {
    await setup(page);
    await page.getByLabel("N4").check({ force: true });
    await expect(page.getByTestId("game-locked")).toHaveCount(2);
    await expect(page.getByRole("button", { name: "Chơi Ghép thẻ" })).toHaveCount(0);
  });

  test("ghép sai không mất cặp; ghép đủ 6 cặp hiện kết quả và lưu kỷ lục", async ({ page }) => {
    await setup(page);
    await startMatch(page);
    await expect(page.getByTestId("match-game")).toBeVisible();
    await expect(page.locator("[data-tile]")).toHaveCount(12);
    const ids = await pairIds(page);
    expect(ids).toHaveLength(6);

    // Sai: chữ Nhật của cặp 0 với nghĩa của cặp 1.
    await tile(page, ids[0], "jp").click();
    await expect(tile(page, ids[0], "jp")).toHaveAttribute("aria-pressed", "true");
    await tile(page, ids[1], "vi").click();
    await expect(page.getByTestId("game-live")).toContainText("Sai");
    await expect(page.getByTestId("match-progress")).toHaveText("0/6 cặp");
    await expect(page.locator("[data-matched]")).toHaveCount(0);
    await expect(tile(page, ids[0], "jp")).toBeEnabled();
    await expect(tile(page, ids[0], "jp")).toHaveAttribute("aria-pressed", "false");

    // Đúng cặp đầu: cả hai ô mờ đi, có chữ "đã ghép".
    await tile(page, ids[0], "jp").click();
    await tile(page, ids[0], "vi").click();
    await expect(page.locator("[data-matched]")).toHaveCount(2);
    await expect(tile(page, ids[0], "vi")).toContainText("đã ghép");
    await expect(page.getByTestId("match-progress")).toHaveText("1/6 cặp");
    await shot(page, "match-playing");

    for (const id of ids.slice(1)) {
      await tile(page, id, "vi").click();
      await tile(page, id, "jp").click();
    }
    const result = page.getByTestId("match-result");
    await expect(result).toBeVisible();
    await expect(result).toContainText("sai 1 lần");
    await expect(result.getByRole("heading", { name: "Xong rồi!" })).toBeFocused();
    await expect(page.getByTestId("match-record")).toContainText("Kỷ lục đầu tiên");
    await expect(page.getByTestId("game-live")).toContainText("Xong");
    await shot(page, "match-result");

    await page.getByRole("button", { name: "Đổi trò" }).click();
    await expect(page.getByText(/Kỷ lục: \d/).first()).toBeVisible();
    // Kỷ lục nằm ở localStorage theo người dùng.
    const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("nihongo:games:")));
    expect(keys).toHaveLength(1);

    await startMatch(page);
    await page.getByRole("button", { name: "Thoát" }).click();
    await expect(page.getByRole("button", { name: "Chơi Ghép thẻ" })).toBeVisible();
  });

  test("ghép thẻ không lộ markup furigana thô (từ có okurigana)", async ({ page }) => {
    await setup(page);
    await startMatch(page);
    await expect(page.locator("[data-tile]")).toHaveCount(12);
    expect(await page.getByTestId("match-game").innerText()).not.toContain("[");
  });

  test("phản xạ không lộ markup furigana thô", async ({ page }) => {
    await setup(page, { clock: true });
    await startReflex(page);
    await expect(page.getByTestId("reflex-game")).toBeVisible();
    expect(await page.getByTestId("reflex-game").innerText()).not.toContain("[");
  });

  test("ghép kanji: ô Hán Việt hiện nghĩa", async ({ page }) => {
    await setup(page);
    await page.getByLabel("Kanji").check({ force: true });
    await startMatch(page);
    await expect(page.locator('[data-side="vi"]').first()).toContainText("·");
  });

  test("phản xạ: chọn đúng +1, sai hiện đáp án đúng, hết 60 giây hiện điểm và kỷ lục", async ({ page }) => {
    await setup(page, { clock: true });
    await startReflex(page);
    await expect(page.getByTestId("reflex-game")).toBeVisible();

    const solve = async () => {
      const base = await page.getByTestId("reflex-prompt").evaluate(promptWord);
      return page.getByRole("button", { name: `nghĩa ${wordIndex(base)}`, exact: true });
    };

    await expect(page.getByTestId("reflex-announce")).toContainText("Từ mới:");
    await expect(page.getByTestId("reflex-announce").locator("[lang=ja]")).not.toHaveText("");
    await (await solve()).click();
    await expect(page.getByTestId("reflex-score")).toHaveText("Điểm: 1");
    await expect(page.getByTestId("game-live")).toContainText("Đúng");
    await page.clock.fastForward(300);

    // Sai: chọn một đáp án khác đáp án đúng.
    const rightIdx = wordIndex(
      await page.getByTestId("reflex-prompt").evaluate(promptWord),
    );
    // Chọn theo tên truy cập (nhãn "nghĩa N"), bỏ đáp án đúng; innerText có cả số phím nên không lọc theo chữ được.
    const wrongBtn = page.getByRole("button", { name: new RegExp(`^nghĩa (?!${rightIdx}$)\\d+$`) }).first();
    await wrongBtn.click();
    await expect(page.getByTestId("reflex-score")).toHaveText("Điểm: 1");
    await expect(page.locator('[data-state="right"]')).toHaveCount(1);
    await expect(page.locator('[data-state="wrong"]')).toHaveCount(1);
    await expect(page.getByTestId("game-live")).toContainText("Đáp án đúng");
    await shot(page, "reflex-playing");
    await page.clock.fastForward(700);
    await expect(page.locator('[data-state="right"]')).toHaveCount(0);

    // Phím 1–4 chọn đáp án.
    await page.keyboard.press("1");
    await expect(page.locator("[data-state]")).not.toHaveCount(0);
    await page.clock.fastForward(700);

    await page.clock.fastForward(61_000);
    await expect(page.getByTestId("reflex-result")).toBeVisible();
    await expect(page.getByTestId("reflex-record")).toBeVisible();
    await expect(page.getByTestId("reflex-result").getByRole("heading", { name: "Hết giờ!" })).toBeFocused();
    await expect(page.getByTestId("game-live")).toContainText("Hết giờ");
    await shot(page, "reflex-result");
    await page.getByRole("button", { name: "Chơi lại" }).click();
    await expect(page.getByTestId("reflex-score")).toHaveText("Điểm: 0");
  });

  test("phản xạ: tạm dừng ẩn câu hỏi, dừng giờ, phím 1 vô hiệu; chơi tiếp chạy lại", async ({ page }) => {
    await setup(page, { clock: true });
    await startReflex(page);
    await expect(page.getByTestId("reflex-prompt")).toBeVisible();
    await page.clock.fastForward(3000);
    await page.getByTestId("reflex-pause").click();
    await expect(page.getByTestId("reflex-prompt")).toHaveCount(0);
    await expect(page.getByTestId("reflex-paused")).toBeVisible();
    await expect(page.getByTestId("game-live")).toHaveText("Đã tạm dừng.");
    await expect(page.getByRole("button", { name: "Chơi tiếp" })).toBeFocused();
    const t0 = await page.getByTestId("reflex-time").textContent();
    await page.clock.fastForward(1500);
    await page.keyboard.press("1");
    await expect(page.getByTestId("reflex-time")).toHaveText(t0!);
    await expect(page.getByTestId("reflex-score")).toHaveText("Điểm: 0");
    await expect(page.getByTestId("reflex-result")).toHaveCount(0);
    await axe(page);
    await page.getByRole("button", { name: "Chơi tiếp" }).click();
    await expect(page.getByTestId("game-live")).toHaveText("Chơi tiếp.");
    await expect(page.getByTestId("reflex-prompt")).toBeVisible();
    await expect(page.getByTestId("reflex-pause")).toBeFocused();
    await page.clock.fastForward(2000);
    await expect(page.getByTestId("reflex-time")).not.toHaveText(t0!);
    // hết giờ vẫn xảy ra sau khi chạy lại
    await page.clock.fastForward(61_000);
    await expect(page.getByTestId("reflex-result")).toBeVisible();
  });

  test("phản xạ: tab ẩn tự tạm dừng, quay lại không tự chạy tiếp", async ({ page }) => {
    await setup(page, { clock: true });
    await startReflex(page);
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(page.getByTestId("reflex-paused")).toBeVisible();
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.clock.fastForward(2000);
    await expect(page.getByTestId("reflex-paused")).toBeVisible();
    await expect(page.getByTestId("reflex-prompt")).toHaveCount(0);
  });

  test("phản xạ cần ít nhất 4 thẻ", async ({ page }) => {
    await setup(page, { cards: cardRows.filter((c) => c.kind === "kanji" && Number(c.id.split(":")[1]) < 3) });
    await page.getByLabel("Kanji").check({ force: true });
    await expect(page.getByTestId("game-locked")).toHaveCount(2);
  });

  for (const [width, height] of [[375, 812], [1440, 900]] as const) {
    test(`không tràn ngang, vùng bấm ≥44px, axe sạch ở ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await setup(page);
      await shot(page, `menu-${width}`);
      await assertNoOverflow(page, `menu @${width}`);
      await assertTapSize(page, `menu @${width}`);
      await axe(page);

      await startMatch(page);
      const ids = await pairIds(page);
      await tile(page, ids[0], "jp").click();
      await shot(page, `match-${width}`);
      await assertNoOverflow(page, `ghép @${width}`);
      await assertTapSize(page, `ghép @${width}`);
      await axe(page);
      await page.getByRole("button", { name: "Thoát" }).click();

      await startReflex(page);
      await expect(page.getByTestId("reflex-game")).toBeVisible();
      await shot(page, `reflex-${width}`);
      await assertNoOverflow(page, `phản xạ @${width}`);
      await assertTapSize(page, `phản xạ @${width}`);
      await axe(page);
    });
  }
});
