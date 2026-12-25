import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { loginViaForm, mockLoggedInBackend } from "./helpers";

const vocabIds = Array.from({ length: 16 }, (_, i) => `vocab:${i}`);
const kanjiIds = Array.from({ length: 8 }, (_, i) => `kanji:${i}`);
const cardRows = [
  ...vocabIds.map((id) => ({ id, kind: "vocab", level: "N5" })),
  ...kanjiIds.map((id) => ({ id, kind: "kanji", level: "N5" })),
  { id: "kana:hira:a", kind: "kana", level: "N5" },
];
const vocabRows = vocabIds.map((id, i) => ({
  card_id: id,
  word: `語${i}`,
  reading: `ご${i}`,
  meaning_vi: `nghĩa ${i}`,
}));
const kanjiRows = kanjiIds.map((id, i) => ({
  card_id: id,
  kanji: `漢${i}`,
  han_viet_main: `âm${i}`,
  meaning_vi: `ý ${i}`,
}));
const ALL_LEARNED = [...vocabIds.slice(0, 8), ...kanjiIds.slice(0, 4)].map((card_id) => ({ card_id }));

/** Đáp án đúng cho một đề (đề là duy nhất trong dữ liệu mẫu). */
function expectedAnswer(prompt: string): string {
  const v = vocabRows.find((r) => r.word === prompt);
  if (v) return v.meaning_vi;
  const m = vocabRows.find((r) => r.meaning_vi === prompt);
  if (m) return m.word;
  const k = kanjiRows.find((r) => r.kanji === prompt);
  if (k) return k.han_viet_main.toUpperCase();
  throw new Error(`đề lạ: ${prompt}`);
}

interface Ctl {
  submits: Record<string, unknown>[];
  /** Số lần submit_quiz đầu tiên bị lỗi mạng. */
  failSubmits: number;
  requests: string[];
}

async function setup(page: Page, learned: { card_id: string }[] = ALL_LEARNED): Promise<Ctl> {
  const ctl: Ctl = { submits: [], failSubmits: 0, requests: [] };
  page.on("request", (r) => ctl.requests.push(r.url()));
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/card_states**", (r) => r.fulfill({ json: learned }));
  await page.route("**/rest/v1/cards**", (r) => r.fulfill({ json: cardRows }));
  await page.route("**/rest/v1/vocab_details**", (r) => r.fulfill({ json: vocabRows }));
  await page.route("**/rest/v1/kanji_details**", (r) => r.fulfill({ json: kanjiRows }));
  await page.route("**/rest/v1/rpc/submit_quiz", (r) => {
    if (ctl.failSubmits > 0) {
      ctl.failSubmits--;
      return r.abort("failed");
    }
    ctl.submits.push(JSON.parse(r.request().postData() ?? "{}") as Record<string, unknown>);
    return r.fulfill({ contentType: "application/json", body: JSON.stringify("accepted") });
  });
  return ctl;
}

/** Mở trang; `start` false thì dừng ở màn chọn chế độ (hoặc màn lỗi), không bấm "Bắt đầu". */
async function openQuiz(page: Page, start = true) {
  await loginViaForm(page);
  await expect(page).toHaveURL(/\/($|\?)|\/khoi-dau/, { timeout: 15_000 });
  await page.goto("/trac-nghiem");
  if (start) await page.getByRole("button", { name: "Bắt đầu" }).click();
}

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
async function axe(page: Page) {
  await page.waitForTimeout(1300); // chờ hiện dần/đếm số xong
  const r = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
}

/** Trả lời câu hiện tại bằng phím; `wrong` true thì chọn một đáp án sai. Trả về đáp án đúng. */
async function answer(page: Page, wrong: boolean) {
  const prompt = (await page.getByTestId("quiz-prompt").innerText()).trim();
  const right = expectedAnswer(prompt);
  const texts = (await page.getByTestId("opt-text").allInnerTexts()).map((t) => t.trim());
  const ri = texts.indexOf(right);
  expect(ri, `đáp án đúng của "${prompt}" phải nằm trong lựa chọn`).toBeGreaterThanOrEqual(0);
  expect(new Set(texts).size).toBe(4);
  const pick = wrong ? (ri + 1) % 4 : ri;
  await page.keyboard.press(String(pick + 1));
  const fb = page.getByTestId("answer-feedback");
  if (wrong) {
    await expect(fb).toContainText("Sai");
    await expect(fb).toContainText(right);
    await expect(fb).toHaveAttribute("aria-live", "polite");
  } else {
    await expect(fb).toContainText("Đúng");
  }
  return { right, texts };
}

test.describe("trắc nghiệm (máy tính 1280px)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("sai 7 câu: hiện 5 câu, nút Xem thêm 2 câu mở nốt", async ({ page }) => {
    await setup(page);
    await openQuiz(page);
    const wrongAt = new Set([0, 1, 2, 3, 4, 5, 6]);
    for (let i = 0; i < 10; i++) {
      await expect(page.getByText(`${i + 1} / 10`)).toBeVisible();
      await answer(page, wrongAt.has(i));
      await page.keyboard.press("Enter");
    }
    await expect(page.getByRole("heading", { level: 1, name: "Xong bài" })).toBeVisible();
    const items = page.getByTestId("wrong-list").getByRole("listitem");
    await expect(items).toHaveCount(5);
    const more = page.getByRole("button", { name: "Xem thêm 2 câu" });
    expect((await more.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await more.click();
    await expect(items).toHaveCount(7);
    await expect(more).toHaveCount(0);
  });

  test("làm đủ 10 câu bằng phím, gửi submit_quiz đúng, không đụng submit_reviews", async ({ page }) => {
    const ctl = await setup(page);
    await openQuiz(page);
    await expect(page.getByTestId("quiz-prompt")).toBeVisible();
    await expect(page.getByRole("navigation")).toHaveCount(0);
    expect((await page.locator("main").boundingBox())?.width).toBeLessThanOrEqual(640);
    await expect(page.getByTestId("shortcut-hint")).toContainText("Enter");
    await axe(page);

    const wrongAt = new Set([2, 6]);
    for (let i = 0; i < 10; i++) {
      await expect(page.getByText(`${i + 1} / 10`)).toBeVisible();
      await expect(page.locator("button[aria-keyshortcuts]")).toHaveCount(4);
      const { right } = await answer(page, wrongAt.has(i));
      if (i === 2) {
        // Sau khi trả lời: nút khóa, đáp án đúng được đánh dấu, axe sạch.
        await expect(page.getByRole("button", { name: /Đáp án đúng/ })).toContainText(right);
        await axe(page);
      }
      // Đã khóa: bấm phím khác không đổi đáp án.
      await page.keyboard.press("1");
      await page.keyboard.press("Enter");
    }

    await expect(page.getByRole("heading", { level: 1, name: "Xong bài" })).toBeVisible();
    await expect(page.getByTestId("quiz-score")).toContainText("8/10");
    await expect(page.getByTestId("quiz-xp")).toHaveText("+8 XP");
    await expect(page.getByTestId("wrong-list").getByRole("listitem")).toHaveCount(2);
    await expect(page.getByTestId("save-status")).toBeEmpty();
    await expect(page.getByRole("link", { name: "Về trang chính" })).toBeVisible();
    await axe(page);

    expect(ctl.submits).toHaveLength(1);
    expect(ctl.submits[0].p_correct).toBe(8);
    expect(ctl.submits[0].p_quiz_id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(ctl.submits[0].p_study_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(ctl.requests.filter((u) => u.includes("submit_reviews"))).toEqual([]);
    expect(ctl.requests.some((u) => u.includes("review_logs"))).toBe(false);

    // "Làm bài khác": bài mới, quiz_id mới.
    await page.getByRole("button", { name: "Làm bài khác" }).click();
    await expect(page.getByTestId("quiz-prompt")).toBeVisible();
    await expect(page.getByText("1 / 10")).toBeVisible();
  });

  test("sai một câu: lưu để ôn lại, menu có lối vào, đúng 2 lần liên tiếp thì gỡ", async ({ page }) => {
    await setup(page);
    await openQuiz(page);
    for (let i = 0; i < 10; i++) {
      await answer(page, i === 4);
      await page.keyboard.press("Enter");
    }
    await expect(page.getByTestId("quiz-score")).toContainText("9/10");
    const KEY = "nihongo:mistakes:00000000-0000-4000-8000-000000000001";
    const read = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "[]") as { options: string[]; correct: number }[], KEY);
    const saved = await read();
    expect(saved).toHaveLength(1);

    // Tổng kết có nút ôn lại; menu có thẻ "Ôn lại 1 câu sai".
    await expect(page.getByTestId("mistakes-review-link")).toHaveAttribute("href", "/on-loi-sai");
    await page.goto("/trac-nghiem");
    await expect(page.getByTestId("mistakes-entry")).toContainText("Ôn lại 1 câu sai");
    await axe(page);
    await page.getByTestId("mistakes-entry").click();

    // Hai lượt đúng liên tiếp thì danh sách rỗng.
    for (const expected of ["Đã gỡ 0 câu khỏi danh sách", "Đã gỡ 1 câu khỏi danh sách"]) {
      const m = (await read())[0];
      await page.getByTestId("choice-option").filter({ hasText: new RegExp(`^${m.options[m.correct].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }).click();
      await expect(page.getByTestId("choice-feedback")).toContainText("Đúng");
      await page.getByRole("button", { name: "Xem kết quả" }).click();
      await expect(page.getByTestId("mistakes-summary")).toHaveText(expected);
      if (expected.includes("0")) await page.getByRole("button", { name: "Ôn tiếp" }).click();
    }
    expect(await read()).toEqual([]);
    await page.goto("/trac-nghiem");
    await expect(page.getByRole("button", { name: "Bắt đầu" })).toBeVisible();
    await expect(page.getByTestId("mistakes-entry")).toHaveCount(0);
  });

  test("chỉ gửi bằng phương thức đọc cho card_states và không ghi bảng nào", async ({ page }) => {
    const writes: string[] = [];
    await setup(page);
    page.on("request", (r) => {
      if (r.url().includes("/rest/v1/") && r.method() !== "GET" && r.method() !== "HEAD" && !r.url().includes("submit_quiz") && !r.url().includes("rpc/get_"))
        writes.push(`${r.method()} ${r.url()}`);
    });
    await openQuiz(page);
    for (let i = 0; i < 10; i++) {
      await answer(page, false);
      await page.keyboard.press("Enter");
    }
    await expect(page.getByTestId("quiz-score")).toContainText("10/10");
    await expect(page.getByTestId("save-status")).toBeEmpty();
    expect(writes.filter((w) => !w.includes("/profiles"))).toEqual([]);
  });

  test("dưới 10 câu hợp lệ: không mở bài, mời học thêm", async ({ page }) => {
    const ctl = await setup(page, ALL_LEARNED.slice(0, 9));
    await openQuiz(page);
    await expect(page.getByTestId("not-enough")).toContainText("cần ít nhất 10 câu, hiện có 9");
    await expect(page.getByRole("link", { name: "Ôn tập" })).toHaveAttribute("href", "/on-tap");
    await expect(page.getByTestId("quiz-prompt")).toHaveCount(0);
    await axe(page);
    expect(ctl.submits).toEqual([]);
  });

  test("tải dữ liệu lỗi: báo cần kết nối mạng, không mở bài", async ({ page }) => {
    await setup(page);
    await page.route("**/rest/v1/vocab_details**", (r) => r.abort("failed"));
    await openQuiz(page, false);
    // supabase-js thử lại yêu cầu GET vài lần trước khi báo lỗi, tối đa 10 giây thì app tự bỏ cuộc.
    await expect(page.getByRole("alert").filter({ hasText: "Trắc nghiệm" })).toContainText("Trắc nghiệm cần kết nối mạng", {
      timeout: 15_000,
    });
    await expect(page.getByTestId("quiz-prompt")).toHaveCount(0);
  });

  test("trình duyệt báo offline: báo cần mạng, không tải dữ liệu", async ({ page }) => {
    const ctl = await setup(page);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
    });
    await openQuiz(page, false);
    await expect(page.getByRole("alert").filter({ hasText: "Trắc nghiệm" })).toContainText("Trắc nghiệm cần kết nối mạng");
    await expect(page.getByTestId("quiz-prompt")).toHaveCount(0);
    expect(ctl.requests.filter((u) => u.includes("vocab_details") || u.includes("card_states"))).toEqual([]);
    await axe(page);
  });

  test("submit lỗi: giữ kết quả, 'Chưa lưu được', Thử lại cùng quiz_id thì thành công", async ({ page }) => {
    const ctl = await setup(page);
    ctl.failSubmits = 1;
    const ids: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("rpc/submit_quiz")) ids.push((JSON.parse(r.postData() ?? "{}") as { p_quiz_id: string }).p_quiz_id);
    });
    await openQuiz(page);
    for (let i = 0; i < 10; i++) {
      await answer(page, i === 0);
      await page.keyboard.press("Enter");
    }
    await expect(page.getByTestId("quiz-score")).toContainText("9/10");
    await expect(page.getByTestId("save-status")).toContainText("Chưa lưu được");
    expect(ctl.submits).toEqual([]);
    await page.getByRole("button", { name: "Thử lại" }).click();
    await expect(page.getByTestId("save-status")).toBeEmpty();
    expect(ctl.submits).toHaveLength(1);
    expect(ctl.submits[0].p_correct).toBe(9);
    expect(ids).toHaveLength(2);
    expect(ids[0]).toBe(ids[1]);
  });

  test("bỏ dở giữa chừng: không gửi gì", async ({ page }) => {
    const ctl = await setup(page);
    await openQuiz(page);
    await answer(page, false);
    await page.keyboard.press("Enter");
    await answer(page, true);
    await page.getByRole("link", { name: "Thoát" }).click();
    await expect(page).toHaveURL(/\/$/);
    expect(ctl.submits).toEqual([]);
    expect(ctl.requests.some((u) => u.includes("submit_quiz"))).toBe(false);
  });
});

test.describe("trắc nghiệm (điện thoại 375px)", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("không tràn ngang, vùng bấm ≥ 44px, axe sạch", async ({ page }) => {
    await setup(page);
    await openQuiz(page);
    await expect(page.getByTestId("quiz-prompt")).toBeVisible();
    await expect(page.getByTestId("shortcut-hint")).toBeHidden();
    for (const b of await page.locator("button[aria-keyshortcuts]").all()) {
      expect((await b.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    const over = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await over()).toBeLessThanOrEqual(0);
    await axe(page);
    await answer(page, true);
    await axe(page);
    expect(await over()).toBeLessThanOrEqual(0);
  });

  test("màn kết quả: không tràn ngang, axe sạch", async ({ page }) => {
    await setup(page);
    await openQuiz(page);
    for (let i = 0; i < 10; i++) {
      await answer(page, i < 2);
      await page.keyboard.press("Enter");
    }
    await expect(page.getByTestId("quiz-score")).toContainText("8/10");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await axe(page);
  });
});

test.describe("giao diện trắc nghiệm: chữ kanji lớn, không tràn, axe", () => {
  for (const width of [375, 1280, 1440]) {
    test(`đề, sau khi trả lời sai, kết quả, chưa đủ câu ở ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 768 ? 812 : 800 });
      const over = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const withAxe = width !== 1440;
      await setup(page);
      await openQuiz(page);
      await expect(page.getByTestId("quiz-prompt")).toBeVisible();
      for (let i = 0; i < 10; i++) {
        await expect(page.getByText(`${i + 1} / 10`)).toBeVisible();
        const prompt = (await page.getByTestId("quiz-prompt").innerText()).trim();
        const isKanji = kanjiRows.some((r) => r.kanji === prompt);
        if (isKanji) {
          const el = page.getByTestId("quiz-prompt");
          expect(await el.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/klee/i);
          expect(await el.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(100);
          const opt = page.getByTestId("opt-text").first();
          expect(await opt.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(22);
        }
        if (i === 0 && withAxe) await axe(page);
        await answer(page, i === 0);
        if (i === 0) {
          expect(await over()).toBeLessThanOrEqual(0);
          await expect(page.getByRole("button", { name: /Bạn chọn/ })).toBeVisible();
          if (withAxe) await axe(page);
        }
        await page.keyboard.press("Enter");
      }
      await expect(page.getByTestId("quiz-score")).toContainText("9/10");
      expect(await over()).toBeLessThanOrEqual(0);
      if (withAxe) await axe(page);
    });

    test(`chưa đủ câu: thanh tiến độ, không tràn ở ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 768 ? 812 : 800 });
      await setup(page, ALL_LEARNED.slice(0, 9));
      await openQuiz(page);
      await expect(page.getByTestId("not-enough")).toBeVisible();
      await expect(page.getByRole("progressbar", { name: /thẻ đã học/ })).toHaveAttribute("aria-valuenow", "9");
      await expect(page.getByText("Đã học 9/10 thẻ cần thiết")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      if (width !== 1440) await axe(page);
    });
  }

  test("10/10: kết quả có dấu triện, không câu sai", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await setup(page);
    await openQuiz(page);
    for (let i = 0; i < 10; i++) {
      await answer(page, false);
      await page.keyboard.press("Enter");
    }
    await expect(page.getByTestId("quiz-score")).toContainText("10/10");
    await expect(page.getByText("Bạn trả lời đúng cả 10 câu.")).toBeVisible();
    await expect(page.locator('[lang="ja"][aria-hidden="true"]').filter({ hasText: "満" })).toBeVisible();
    await axe(page);
  });
});

/** Giả speechSynthesis như speech.spec.ts: speak ghi `lang|text` vào window.__spoken. */
async function fakeSpeech(page: Page, voices: { name: string; lang: string }[]) {
  await page.addInitScript((voices) => {
    const w = window as unknown as { __spoken: string[] };
    w.__spoken = [];
    const list = voices.map((v) => ({ ...v, localService: true, default: false, voiceURI: v.name }));
    class FakeUtterance {
      text: string;
      lang = "";
      rate = 1;
      voice: unknown = null;
      onend?: () => void;
      onerror?: () => void;
      constructor(text: string) {
        this.text = text;
      }
    }
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: FakeUtterance });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => list,
        speak: (u: { text: string; lang: string; onend?: () => void }) => {
          w.__spoken.push(`${u.lang}|${u.text}`);
          setTimeout(() => u.onend?.(), 50);
        },
        cancel: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    });
  }, voices);
}
const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken);

test.describe("trắc nghiệm nghe (FR-C3)", () => {
  test.use({ viewport: { width: 375, height: 812 } });
  const LISTEN_LEARNED = vocabIds.slice(0, 12).map((card_id) => ({ card_id }));

  test("có giọng: chọn Nghe, phát cách đọc câu 1, chữ ẩn đến khi trả lời, đủ 10 câu, gửi submit_quiz", async ({ page }) => {
    await fakeSpeech(page, [{ name: "Kyoko giả", lang: "ja-JP" }]);
    const ctl = await setup(page, LISTEN_LEARNED);
    await openQuiz(page, false);
    const listenRadio = page.getByRole("radio", { name: /Nghe/ });
    await expect(listenRadio).toBeEnabled();
    await expect(page.getByTestId("listen-locked")).toHaveCount(0);
    await axe(page);
    await listenRadio.check();
    await page.getByRole("button", { name: "Bắt đầu" }).click();

    for (let i = 0; i < 10; i++) {
      await expect(page.getByText(`${i + 1} / 10`)).toBeVisible();
      const log = await spoken(page);
      // Mỗi câu phát một lần khi bấm; câu 1 được nghe lại hai lần (nút và phím R).
      expect(log).toHaveLength(i === 0 ? 1 : i + 3);
      const last = log[log.length - 1];
      const reading = last.split("|")[1];
      expect(last.startsWith("ja-JP|")).toBe(true);
      const card = vocabRows.find((r) => r.reading === reading)!;
      expect(card, `cách đọc ${reading} thuộc bộ mẫu`).toBeTruthy();
      // Chưa trả lời: không lộ chữ lẫn cách đọc.
      await expect(page.getByTestId("quiz-prompt")).toHaveCount(0);
      await expect(page.getByText(card.word)).toHaveCount(0);
      await expect(page.getByText(reading)).toHaveCount(0);
      const replay = page.getByRole("button", { name: "Nghe lại" });
      const box = await replay.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(56);
      expect(box!.height).toBeGreaterThanOrEqual(56);
      if (i === 0) {
        await replay.click();
        await page.keyboard.press("r");
        expect(await spoken(page)).toEqual([log[0], log[0], log[0]]);
        await axe(page);
      }
      const texts = (await page.getByTestId("opt-text").allInnerTexts()).map((t) => t.trim());
      expect(texts).toContain(card.meaning_vi);
      const wrong = i === 3;
      const ri = texts.indexOf(card.meaning_vi);
      await page.keyboard.press(String(((wrong ? ri + 1 : ri) % 4) + 1));
      await expect(page.getByTestId("quiz-prompt")).toHaveText(card.word);
      await expect(page.getByText(reading)).toBeVisible();
      if (i === 0) await axe(page);
      await page.keyboard.press("Enter");
      // Câu tiếp được phát ngay khi bấm "Câu tiếp"/Enter (trừ câu cuối).
      if (i < 9) await expect(page.getByText(`${i + 2} / 10`)).toBeVisible();
    }
    await expect(page.getByRole("heading", { level: 1, name: "Xong bài" })).toBeVisible();
    await expect(page.getByTestId("quiz-score")).toContainText("9/10");
    const wrongItem = page.getByTestId("wrong-list").getByRole("listitem");
    await expect(wrongItem).toHaveCount(1);
    await expect(wrongItem).toContainText(/語\d+/);
    await expect(wrongItem).toContainText(/ご\d+/);
    await expect(wrongItem).toContainText(/nghĩa \d+/);
    await expect(page.getByTestId("save-status")).toBeEmpty();
    await axe(page);
    expect(ctl.submits).toHaveLength(1);
    expect(ctl.submits[0].p_correct).toBe(9);
    expect(ctl.requests.some((u) => u.includes("review_logs") || u.includes("submit_reviews"))).toBe(false);
  });

  test("không có giọng: chế độ Nghe bị khóa, có link Cài đặt", async ({ page }) => {
    await fakeSpeech(page, [{ name: "English", lang: "en-US" }]);
    await setup(page, LISTEN_LEARNED);
    await openQuiz(page, false);
    await expect(page.getByRole("radio", { name: /Nghe/ })).toBeDisabled();
    await expect(page.getByRole("radio", { name: /Đọc/ })).toBeChecked();
    await expect(page.getByText("Chọn nghĩa, chữ, âm Hán Việt hoặc điền từ vào câu")).toBeVisible();
    await expect(page.getByTestId("listen-locked")).toContainText("Thiết bị chưa có giọng tiếng Nhật");
    await expect(page.getByRole("link", { name: /Cài đặt/ })).toHaveAttribute("href", "/cai-dat");
    await axe(page);
    await page.getByRole("button", { name: "Bắt đầu" }).click();
    await expect(page.getByTestId("quiz-prompt")).toBeVisible();
    expect(await spoken(page)).toEqual([]);
  });
});

test.describe("trắc nghiệm: dạng điền từ vào câu (vocab-cloze)", () => {
  const WORDS: [string, string][] = [
    ["学生", "がくせい"],
    ["先生", "せんせい"],
    ["会社", "かいしゃ"],
    ["電話", "でんわ"],
    ["映画", "えいが"],
    ["友達", "ともだち"],
    ["天気", "てんき"],
    ["時間", "じかん"],
    ["仕事", "しごと"],
    ["言葉", "ことば"],
    ["新聞", "しんぶん"],
    ["料理", "りょうり"],
  ];
  const ids = WORDS.map((_, i) => `vocab:${i}`);
  const rows = WORDS.map(([word, reading], i) => ({
    card_id: ids[i],
    word,
    reading,
    meaning_vi: `nghĩa ${i}`,
    example_ja: `私[わたし]の ${word}[${reading}]です。`,
    example_vi: `Đây là điều số ${i}.`,
  }));

  async function setupCloze(page: Page) {
    // Math.random cố định (mulberry32) để dạng câu lặp lại giữa các lần chạy.
    await page.addInitScript(() => {
      let a = 20261221;
      Math.random = () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    });
    await mockLoggedInBackend(page);
    await page.route("**/rest/v1/card_states**", (r) => r.fulfill({ json: ids.map((card_id) => ({ card_id })) }));
    await page.route("**/rest/v1/cards**", (r) => r.fulfill({ json: ids.map((id) => ({ id, kind: "vocab", level: "N5" })) }));
    await page.route("**/rest/v1/vocab_details**", (r) => r.fulfill({ json: rows }));
    await page.route("**/rest/v1/kanji_details**", (r) => r.fulfill({ json: [] }));
    await page.route("**/rest/v1/rpc/submit_quiz", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify("accepted") }));
    await openQuiz(page);
  }

  /** Trả lời đúng các câu thường cho đến khi gặp câu điền từ; dừng tại câu đó (chưa trả lời). */
  async function goToCloze(page: Page) {
    for (let i = 0; i < 10; i++) {
      await expect(page.getByText(`${i + 1} / 10`)).toBeVisible();
      if (await page.getByTestId("quiz-cloze-vi").count()) return;
      const prompt = (await page.getByTestId("quiz-prompt").innerText()).trim();
      const row = rows.find((r) => r.word === prompt) ?? rows.find((r) => r.meaning_vi === prompt);
      const right = row?.word === prompt ? row.meaning_vi : row?.word;
      const texts = (await page.getByTestId("opt-text").allInnerTexts()).map((t) => t.trim());
      await page.keyboard.press(String(texts.indexOf(right ?? "") + 1));
      await page.keyboard.press("Enter");
    }
    throw new Error("không gặp câu điền từ trong 10 câu");
  }

  test("câu điền từ: ô trống có nhãn, bản dịch làm gợi ý; chọn đúng hiện câu đầy đủ", async ({ page }) => {
    await setupCloze(page);
    await goToCloze(page);
    const prompt = page.getByTestId("quiz-prompt");
    await expect(prompt.getByText("chỗ trống")).toHaveCount(1);
    await expect(prompt).not.toContainText("学生");
    await expect(page.getByTestId("quiz-cloze-vi")).toContainText("Đây là điều số");
    const cardEl = page.getByRole("group", { name: /^Câu \d+ trên 10$/ });
    expect(await cardEl.locator("[lang=ja] ruby rt").count()).toBeGreaterThan(0);
    const texts = (await page.getByTestId("opt-text").allInnerTexts()).map((t) => t.trim());
    expect(new Set(texts).size).toBe(4);
    expect(texts.every((t) => WORDS.some(([w]) => w === t))).toBe(true);
    for (const b of await page.locator("button[aria-keyshortcuts]").all()) expect((await b.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await axe(page);

    // Đáp án đúng là từ có ví dụ ghép với bản dịch đang hiện.
    const n = Number((await page.getByTestId("quiz-cloze-vi").innerText()).replace(/\D/g, ""));
    const right = WORDS[n][0];
    await page.keyboard.press(String(texts.indexOf(right) + 1));
    await expect(page.getByTestId("answer-feedback")).toContainText("Đúng");
    await expect(prompt).toContainText(right);
    // Từ đích (phần tô vàng) giữ furigana như trong câu gốc.
    const filled = prompt.locator("ruby", { hasText: right });
    await expect(filled).toHaveCount(1);
    await expect(filled.locator("rt")).toHaveText(WORDS[n][1]);
    await expect(prompt.getByText("chỗ trống")).toHaveCount(0);
    await axe(page);
  });

  test("có bộ từ nhiễu soạn sẵn: lựa chọn đúng là từ đích và 3 từ đó", async ({ page }) => {
    const curated = Object.fromEntries(ids.map((id, i) => [id, [`甲${i}`, `乙${i}`, `丙${i}`]]));
    await page.route("**/data/cloze-distractors.json", (r) => r.fulfill({ json: curated }));
    await setupCloze(page);
    await goToCloze(page);
    const n = Number((await page.getByTestId("quiz-cloze-vi").innerText()).replace(/\D/g, ""));
    const texts = (await page.getByTestId("opt-text").allInnerTexts()).map((t) => t.trim());
    expect([...texts].sort()).toEqual([WORDS[n][0], `甲${n}`, `乙${n}`, `丙${n}`].sort());
    await page.keyboard.press(String(texts.indexOf(WORDS[n][0]) + 1));
    await expect(page.getByTestId("answer-feedback")).toContainText("Đúng");
  });

  test("thẻ bị bỏ trong bộ từ nhiễu (null): không có câu điền từ cho nó", async ({ page }) => {
    // Bỏ mọi thẻ: bài vẫn đủ 10 câu từ các dạng khác, không câu nào là điền từ.
    await page.route("**/data/cloze-distractors.json", (r) => r.fulfill({ json: Object.fromEntries(ids.map((id) => [id, null])) }));
    await setupCloze(page);
    for (let i = 0; i < 10; i++) {
      await expect(page.getByText(`${i + 1} / 10`)).toBeVisible();
      await expect(page.getByTestId("quiz-cloze-vi")).toHaveCount(0);
      const prompt = (await page.getByTestId("quiz-prompt").innerText()).trim();
      const row = rows.find((r) => r.word === prompt) ?? rows.find((r) => r.meaning_vi === prompt);
      const right = row?.word === prompt ? row.meaning_vi : row?.word;
      const texts = (await page.getByTestId("opt-text").allInnerTexts()).map((t) => t.trim());
      await page.keyboard.press(String(texts.indexOf(right ?? "") + 1));
      await page.keyboard.press("Enter");
    }
  });

  test("không tải được bộ từ nhiễu (offline/lỗi): vẫn ra câu điền từ với nhiễu ngẫu nhiên", async ({ page }) => {
    await page.route("**/data/cloze-distractors.json", (r) => r.abort());
    await setupCloze(page);
    await goToCloze(page);
    const texts = (await page.getByTestId("opt-text").allInnerTexts()).map((t) => t.trim());
    expect(new Set(texts).size).toBe(4);
    expect(texts.every((t) => WORDS.some(([w]) => w === t))).toBe(true);
  });

  test("câu điền từ sai: lưu vào ôn lỗi sai và hiện lại ở /on-loi-sai", async ({ page }) => {
    await setupCloze(page);
    await goToCloze(page);
    const texts = (await page.getByTestId("opt-text").allInnerTexts()).map((t) => t.trim());
    const n = Number((await page.getByTestId("quiz-cloze-vi").innerText()).replace(/\D/g, ""));
    const right = WORDS[n][0];
    const wrongIdx = (texts.indexOf(right) + 1) % 4;
    await page.keyboard.press(String(wrongIdx + 1));
    await expect(page.getByTestId("answer-feedback")).toContainText("Sai");
    await expect(page.getByTestId("answer-feedback")).toContainText(right);

    const saved = await page.evaluate(() => {
      const k = Object.keys(localStorage).find((x) => x.startsWith("nihongo:mistakes:"));
      return k ? (JSON.parse(localStorage.getItem(k) ?? "[]") as { id: string; stemKind: string; stem: string; stemNote: string }[]) : [];
    });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ id: `quiz:vocab:${n}:vocab-cloze`, stemKind: "cloze" });
    expect(saved[0].stem).toContain("＿＿");

    await page.goto("/on-loi-sai");
    await expect(page.getByText("Chọn từ điền vào chỗ trống.")).toBeVisible();
    await expect(page.getByText(`Đây là điều số ${n}.`)).toBeVisible();
    await expect(page.getByText("chỗ trống", { exact: true })).toHaveCount(1);
    await page.getByTestId("choice-option").filter({ hasText: new RegExp(`^${right}$`) }).click();
    await expect(page.getByTestId("choice-feedback")).toContainText("Đúng");
  });

  test("tổng kết: câu điền từ sai hiện bằng furigana, không lộ markup, không lặp cách đọc", async ({ page }) => {
    await setupCloze(page);
    await goToCloze(page);
    const texts = (await page.getByTestId("opt-text").allInnerTexts()).map((t) => t.trim());
    const n = Number((await page.getByTestId("quiz-cloze-vi").innerText()).replace(/\D/g, ""));
    const right = WORDS[n][0];
    await page.keyboard.press(String(((texts.indexOf(right) + 1) % 4) + 1));
    await expect(page.getByTestId("answer-feedback")).toContainText("Sai");
    // Các câu còn lại trả lời bừa cho tới khi hiện tổng kết.
    for (let i = 0; i < 10 && !(await page.getByTestId("quiz-score").count()); i++) {
      await page.keyboard.press("Enter");
      if (await page.getByTestId("quiz-score").count()) break;
      await page.keyboard.press("1");
    }
    await expect(page.getByTestId("quiz-score")).toBeVisible();
    const list = page.getByTestId("wrong-list");
    await expect(list).not.toContainText("[");
    await expect(list).not.toContainText("］");
    expect(await list.locator("ruby rt").count()).toBeGreaterThan(0);
    await expect(list.locator("ruby", { hasText: right }).first()).toBeVisible();
  });
});
