import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { expireSessionKeepingShell, loginAndWaitHome, mockLoggedInBackend } from "./helpers";
import { fakeVoices, utterances } from "./voices";
import { fakeAudio, playedClips, routeManifest } from "./clips";

const USER_ID = "00000000-0000-4000-8000-000000000001";
const SHOTS = "C:/Users/hai/.local/share/nihongo-visual-audit/mock-context";

// ---- Dữ liệu mẫu ----
const KANJI_WORDS = ["日本", "学生", "先生", "友達", "電話", "会社", "図書館", "天気", "毎日", "今日", "来年", "病院", "駅前", "食堂", "新聞", "果物"];
const VOCAB = Array.from({ length: 30 }, (_, i) => {
  const kanji = i < KANJI_WORDS.length;
  const word = kanji ? KANJI_WORDS[i] : `ことば${String.fromCharCode(65 + (i - KANJI_WORDS.length))}`;
  // Từ kana có câu ví dụ cho câu ngữ cảnh; số thứ tự trong câu để test suy ra đáp án.
  const example = kanji ? null : `${i}ばんめの ${word} です。`;
  return { id: `vocab:${i}`, word, reading: kanji ? `よみ${i}` : word, meaning: `nghĩa ${i}`, example };
});
const CHOICES = ["いち", "に", "さん", "よん"];

const line = (speaker: string, ja: string, ruby: string, vi: string) => ({ speaker, ja, ruby, vi });
const question = (n: number) => ({
  prompt_ja: `しつもん${n}`,
  prompt_ruby: `しつもん${n}`,
  prompt_vi: `Câu hỏi ${n}?`,
  choices: CHOICES,
  choices_vi: ["1", "2", "3", "4"],
  answer: n % 4,
  explain_vi: `Giải thích câu ${n}.`,
});
const SPEAKERS = [
  { id: "a", name: "てんいん", name_vi: "Nhân viên" },
  { id: "b", name: "ミン", name_vi: "Minh" },
];
function passage(id: string, kind: "reading" | "listening", level: string, sort: number) {
  return {
    id,
    kind,
    level,
    sort,
    title: `Tiêu đề ${id}`,
    title_ja: "コンビニで",
    title_ruby: "コンビニで",
    topic: "mua sắm",
    scene_vi: "Bối cảnh bí mật.",
    speakers: kind === "listening" ? SPEAKERS : [],
    paragraphs:
      kind === "listening"
        ? [[line("a", "いらっしゃいませ。", "いらっしゃいませ。", "Xin mời."), line("b", "パンをください。", "パンをください。", "Cho tôi bánh mì.")]]
        : [[line("", "私は学生です。", "私[わたし]は学生[がくせい]です。", "Tôi là sinh viên.")]],
    glossary: [],
    questions: [question(1), question(2), question(3)],
  };
}
const PASSAGES = [
  passage("r-a", "reading", "N5", 1),
  passage("r-b", "reading", "N5", 2),
  passage("r-c", "reading", "N5", 3),
  passage("l-a", "listening", "N5", 1),
  passage("l-b", "listening", "N5", 2),
  passage("l-c", "listening", "N5", 3),
  passage("r-n4", "reading", "N4", 1),
];
const exercise = (i: number) => ({
  type: "cloze",
  prompt_ja: `わたし＿＿がくせいです${i}。`,
  answer: "は",
  choices: ["は", "が", "を", "に"],
  vi: `Tôi là sinh viên ${i}.`,
});
const GRAMMAR = [
  ...Array.from({ length: 10 }, (_, i) => ({ point_id: `n5-${i}`, level: "N5", sort: i, title: `Điểm N5 ${i}`, exercises: [exercise(i), exercise(i + 50)] })),
  ...Array.from({ length: 3 }, (_, i) => ({ point_id: `n4-${i}`, level: "N4", sort: i, title: `Điểm N4 ${i}`, exercises: [exercise(i)] })),
];

async function mockContent(page: Page, opts: { profileLevel?: string } = {}) {
  const backend = await mockLoggedInBackend(page);
  if (opts.profileLevel) backend.row.level = opts.profileLevel;
  await page.route("**/rest/v1/card_states**", (r) => r.fulfill({ json: [] }));
  await page.route("**/rest/v1/cards**", (r) => r.fulfill({ json: VOCAB.map((v) => ({ id: v.id, kind: "vocab", level: "N5" })) }));
  await page.route("**/rest/v1/vocab_details**", (r) =>
    r.fulfill({ json: VOCAB.map((v) => ({ card_id: v.id, word: v.word, reading: v.reading, meaning_vi: v.meaning, example_ja: v.example, example_vi: v.example ? `Ví dụ ${v.word}` : null })) }),
  );
  await page.route("**/rest/v1/kanji_details**", (r) => r.fulfill({ json: [] }));
  await page.route("**/rest/v1/grammar_details**", (r) => {
    const url = new URL(r.request().url());
    expect(url.searchParams.get("cards.published")).toBe("eq.true");
    const lv = url.searchParams.get("level");
    return r.fulfill({ json: GRAMMAR.filter((g) => !lv || `eq.${g.level}` === lv) });
  });
  await page.route("**/rest/v1/reading_passages**", (r) => {
    const url = new URL(r.request().url());
    const kind = url.searchParams.get("kind");
    const lv = url.searchParams.get("level");
    return r.fulfill({
      json: PASSAGES.filter((p) => (!kind || `eq.${p.kind}` === kind) && (!lv || `eq.${p.level}` === lv)),
    });
  });
}

// ---- Giọng giả ----
interface SpeechWin {
  __spoken: { text: string }[];
}
async function fakeSpeech(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as SpeechWin;
    w.__spoken = [];
    class FakeUtterance {
      text: string;
      lang = "";
      rate = 1;
      pitch = 1;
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
        getVoices: () => [{ name: "Fake", lang: "ja-JP", localService: true, default: false, voiceURI: "Fake" }],
        speak: (u: FakeUtterance) => {
          w.__spoken.push({ text: u.text });
          setTimeout(() => u.onend?.(), 30);
        },
        cancel: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    });
  });
}
const spokenCount = (page: Page) => page.evaluate(() => (window as unknown as SpeechWin).__spoken.length);

// ---- Tiện ích ----
const axe = async (page: Page) => {
  await page.waitForTimeout(500);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Đáp án đúng của một câu, suy ra từ nhãn câu hỏi. */
function correctOf(legend: string): string {
  if (legend.includes("Chọn từ điền")) return "は";
  const ctx = /(\d+)ばんめの/.exec(legend);
  if (ctx && legend.includes("Chọn từ hợp")) return VOCAB[Number(ctx[1])].word;
  const m = /しつもん(\d)/.exec(legend);
  if (m) return CHOICES[Number(m[1]) % 4];
  const v = VOCAB.find((x) => legend.includes(x.word));
  if (!v) throw new Error(`đề lạ: ${legend}`);
  return legend.includes("cách đọc") ? v.reading : v.meaning;
}

/** Làm hết các câu ở phần đang xem: `right` chọn đúng, ngược lại chọn một đáp án sai. */
async function answerSection(page: Page, right: boolean) {
  const qs = page.getByTestId("mock-question");
  const n = await qs.count();
  for (let i = 0; i < n; i++) {
    const q: Locator = qs.nth(i);
    const correct = correctOf(await q.locator("legend").innerText());
    const options = (await q.locator("label [lang]").allInnerTexts()).map((t) => t.trim());
    const target = right ? correct : options.find((o) => o !== correct)!;
    expect(options).toContain(correct);
    await q.getByText(target, { exact: true }).click();
  }
  return n;
}
const goSection = (page: Page, name: RegExp) => page.getByRole("navigation", { name: "Các phần thi" }).getByRole("button", { name }).click();
const startN5 = async (page: Page) => {
  await page.goto("/thi-thu");
  await expect(page.getByRole("button", { name: "Bắt đầu" })).toBeEnabled();
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Phần 1\/4/ })).toBeVisible();
};
const submit = async (page: Page) => {
  await page.getByRole("button", { name: "Nộp bài" }).click();
  const dialog = page.getByRole("dialog", { name: "Nộp bài?" });
  await expect(dialog).toBeVisible();
  return dialog;
};

test.describe("Thi thử", () => {
  test("thẻ lối vào ở trang Trắc nghiệm dẫn tới /thi-thu", async ({ page }) => {
    await mockContent(page);
    await loginAndWaitHome(page);
    await page.goto("/trac-nghiem");
    await page.getByTestId("mock-entry").click();
    await expect(page).toHaveURL(/\/thi-thu$/);
    await expect(page.getByRole("heading", { level: 1, name: "Thi thử" })).toBeVisible();
  });

  for (const [w, h] of [
    [1280, 800],
    [375, 812],
  ] as const) {
    test(`màn bắt đầu ${w}px: cấp mặc định theo hồ sơ, cấu trúc, axe sạch, không tràn ngang`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await mockContent(page, { profileLevel: "N4" });
      await loginAndWaitHome(page);
      await page.goto("/thi-thu");
      await expect(page.getByRole("heading", { level: 1, name: "Thi thử" })).toBeVisible();
      await expect(page.getByRole("radio", { name: "N4" })).toBeChecked();
      await page.locator("label").filter({ hasText: /^N5$/ }).click();
      await expect(page.getByRole("radio", { name: "N5" })).toBeChecked();
      const structure = page.getByTestId("mock-structure");
      await expect(structure).toContainText("Chữ và từ vựng");
      await expect(structure).toContainText("12 câu");
      await expect(structure).toContainText("8 câu");
      await expect(structure).toContainText("2 bài · 6 câu");
      await expect(page.getByTestId("mock-shortfall")).toHaveCount(0);
      await expect(page.getByText("40 phút").first()).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await axe(page);
    });
  }

  test("thiếu nội dung: báo rõ trên màn bắt đầu, vẫn làm được phần còn lại", async ({ page }) => {
    await mockContent(page);
    await loginAndWaitHome(page);
    await page.goto("/thi-thu");
    await page.locator("label").filter({ hasText: /^N4$/ }).click();
    const notice = page.getByTestId("mock-shortfall");
    await expect(notice).toContainText("Chữ và từ vựng có 0/12 câu");
    await expect(notice).toContainText("Ngữ pháp có 3/8 câu");
    await expect(notice).toContainText("Nghe có 0/2 bài");
    await page.getByRole("button", { name: "Bắt đầu" }).click();
    await expect(page.getByText("Phần này chưa có nội dung cho cấp N4")).toBeVisible();
    await goSection(page, /Phần 2: Ngữ pháp/);
    expect(await page.getByTestId("mock-question").count()).toBe(3);
  });

  test("đang làm bài ở 1440px: ẩn thanh bên và thanh đáy; ở 375px ẩn thanh đáy; phiếu dự thi vẫn có thanh bên", async ({ page }) => {
    await fakeSpeech(page);
    await mockContent(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAndWaitHome(page);
    await page.goto("/thi-thu");
    await expect(page.locator("[data-app-side]")).toBeVisible();
    await page.getByRole("button", { name: "Bắt đầu" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /Phần 1\/4/ })).toBeVisible();
    await expect(page.locator("[data-app-side]")).toBeHidden();
    await expect(page.locator("[data-app-bottom-nav]")).toBeHidden();
    expect(await page.locator("[data-app-pad]").evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft))).toBe(0);
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.locator("[data-app-bottom-nav]")).toBeHidden();
  });

  test("làm hết 4 phần, nộp có hộp xác nhận, kết quả theo phần, xem lại, không hiện đúng/sai khi làm", async ({ page }) => {
    await fakeSpeech(page);
    await mockContent(page);
    await loginAndWaitHome(page);
    await startN5(page);

    // Khi làm bài: có đồng hồ, không hiện đúng/sai.
    await expect(page.getByTestId("mock-clock")).toHaveText(/^(39:5\d|40:00)$/);
    await expect(page.getByText("Đáp án đúng")).toHaveCount(0);
    await expect(page.getByText("✕ Sai")).toHaveCount(0);

    // Phần 1: từ vựng 12 câu, đúng hết.
    expect(await answerSection(page, true)).toBe(12);
    await expect(page.getByRole("button", { name: /Phần 1: Từ vựng.*đã làm 12\/12/ })).toBeVisible();
    // Phần 2: ngữ pháp 8 câu, sai hết.
    await page.getByRole("button", { name: "Phần sau" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /Phần 2\/4: Ngữ pháp/ })).toBeFocused();
    expect(await answerSection(page, false)).toBe(8);
    // Phần 3: đọc hiểu, 2 bài đọc (chữ có furigana), đúng hết.
    await page.getByRole("button", { name: "Phần sau" }).click();
    await expect(page.getByRole("article")).toHaveCount(2);
    await expect(page.locator("article rt").first()).toBeVisible();
    await page.getByRole("button", { name: "Furigana" }).click();
    await expect(page.locator("article rt")).toHaveCount(0);
    await page.getByRole("button", { name: "Furigana" }).click();
    expect(await answerSection(page, true)).toBe(6);
    // Phần 4: nghe, nghe 2 lần, không hiện lời thoại; làm đúng 2/3 trên mỗi bài (bỏ trống câu cuối bài đầu).
    await page.getByRole("button", { name: "Phần sau" }).click();
    await expect(page.getByTestId("mock-listening")).toHaveCount(2);
    await expect(page.getByText("いらっしゃいませ")).toHaveCount(0);
    await expect(page.getByText("Lời thoại chỉ hiện sau khi nộp bài.").first()).toBeVisible();
    expect(await answerSection(page, true)).toBe(6);

    // Nộp: hộp xác nhận, đủ câu.
    let dialog = await submit(page);
    await expect(dialog.getByTestId("confirm-text")).toContainText("đã trả lời hết");
    await dialog.getByRole("button", { name: "Làm tiếp" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    dialog = await submit(page);
    await dialog.getByRole("button", { name: "Nộp bài" }).click();

    // Kết quả: 12 + 0 + 6 + 6 = 24/32.
    await expect(page.getByTestId("mock-total")).toHaveText("Đúng 24/32 câu (75%)");
    await expect(page.getByText("không phải thang điểm JLPT")).toBeVisible();
    const rows = page.getByTestId("section-score");
    await expect(rows).toHaveCount(4);
    await expect(rows.nth(0)).toContainText("12/12 câu đúng (100%)");
    await expect(rows.nth(1)).toContainText("0/8 câu đúng (0%)");
    await expect(rows.nth(2)).toContainText("6/6 câu đúng (100%)");
    await expect(rows.nth(3)).toContainText("6/6 câu đúng (100%)");
    const advice = page.getByTestId("mock-advice");
    await expect(advice).toContainText("Ngữ pháp");
    await expect(advice.getByRole("link", { name: /Học ngữ pháp/ })).toHaveAttribute("href", "/ngu-phap");

    // Xem lại: đáp án đúng đánh dấu bằng chữ; câu sai có chữ và giải thích; lời thoại bài nghe có mặt.
    const review = page.getByTestId("review-question");
    await expect(review).toHaveCount(32);
    const wrong = page.locator('[data-testid="review-question"][data-outcome="wrong"]');
    await expect(wrong).toHaveCount(8);
    await expect(wrong.first()).toContainText("✕ Sai");
    await expect(wrong.first()).toContainText("✓ Đáp án đúng");
    await expect(wrong.first()).toContainText("✕ Bạn đã chọn");
    await expect(wrong.first()).toContainText("Điểm ngữ pháp");
    await expect(wrong.first()).toContainText("Nghĩa: Tôi là sinh viên");
    await expect(page.locator('[data-testid="review-question"][data-outcome="correct"]').first()).toContainText("✓ Bạn chọn, đáp án đúng");
    await page.getByText(/Lời thoại: 1/).click();
    await expect(page.getByText("いらっしゃいませ。").first()).toBeVisible();
    await axe(page);

    // Bài làm dở đã xóa, lịch sử đã ghi, khóa gắn userId.
    const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("nihongo:mock-test:")));
    expect(keys).toEqual([`nihongo:mock-test:history:${USER_ID}`]);
    expect(keys.some((k) => k.endsWith(":local"))).toBe(false);

    // Quay về màn bắt đầu: lịch sử có lần vừa thi; Xem lại mở đúng kết quả.
    await page.getByRole("button", { name: "Về màn bắt đầu" }).click();
    const hist = page.getByTestId("mock-history");
    await expect(hist.getByRole("listitem")).toHaveCount(1);
    await expect(hist).toContainText("24/32 câu đúng");
    await hist.getByRole("button", { name: "Xem lại" }).click();
    await expect(page.getByTestId("mock-total")).toHaveText("Đúng 24/32 câu (75%)");
    await expect(page.getByTestId("review-question")).toHaveCount(32);

    // Làm đề mới: vào thẳng bài mới với đồng hồ đầy.
    await page.getByRole("button", { name: "Làm đề mới" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /Phần 1\/4/ })).toBeVisible();
    await expect(page.getByTestId("mock-clock")).toHaveText(/^(39:5\d|40:00)$/);
  });

  for (const [w, h] of [[375, 812], [1280, 800]]) {
    test(`câu ngữ cảnh ở ${w}px: có chỗ trống, không có bản dịch; xem lại hiện câu đầy đủ với từ đích tô vàng`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await mockContent(page);
    await loginAndWaitHome(page);
    await startN5(page);
    const ctx = page.getByTestId("mock-question").filter({ hasText: "Chọn từ hợp với chỗ trống" });
    await expect(ctx).toHaveCount(4);
    await expect(ctx.first().locator("legend")).toContainText("chỗ trống");
    await expect(ctx.first().locator("legend [lang='ja']").first()).toBeVisible();
    await expect(page.getByText("Ví dụ ことば")).toHaveCount(0);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await ctx.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/${page.viewportSize()!.width}-lam-bai.png` });
    await answerSection(page, true);
    const dialog = await submit(page);
    await dialog.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByTestId("mock-total")).toBeVisible();
    const rv = page.getByTestId("review-question").filter({ hasText: "Từ cần điền" });
    await expect(rv).toHaveCount(4);
    await expect(rv.first().locator(".ui-mark")).toHaveText(/ことば[A-Z]/);
    await expect(rv.first()).not.toContainText("＿＿");
    await rv.first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/${page.viewportSize()!.width}-xem-lai.png` });
    await axe(page);
  });
  }

  test("luyện phần yếu từ vựng: câu ngữ cảnh hiện chỗ trống, trả lời xong hiện từ đúng đã điền", async ({ page }) => {
    await fakeSpeech(page);
    await mockContent(page);
    await loginAndWaitHome(page);
    await startN5(page);
    await answerSection(page, false);
    const dialog = await submit(page);
    await dialog.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByTestId("mock-total")).toBeVisible();
    await page.getByTestId("mock-advice").getByTestId("mock-practice").first().click();
    await expect(page.getByText("1 / 10")).toBeVisible();
    for (let i = 0; i < 10; i++) {
      const stem = page.getByRole("group", { name: /^Câu \d+ trên/ });
      if ((await stem.innerText()).includes("chỗ trống")) {
        await expect(stem.locator(".ui-mark")).toHaveCount(0);
        const opts = page.getByTestId("choice-option");
        await opts.first().click();
        await expect(page.getByTestId("choice-feedback")).not.toBeEmpty();
        await expect(stem.locator(".ui-mark")).toHaveText(/ことば[A-Z]/);
        await expect(stem.locator(".ui-mark")).toHaveCount(1);
        return;
      }
      await page.getByTestId("choice-option").first().click();
      await page.getByRole("button", { name: /^(Câu tiếp|Xem kết quả)/ }).click();
    }
    throw new Error("không gặp câu ngữ cảnh trong bài luyện");
  });

  test("bài làm dở và lịch sử dạng cũ (đề 6/6, chữ ký cũ) không làm vỡ trang", async ({ page }) => {
    await mockContent(page);
    await loginAndWaitHome(page);
    await page.evaluate(
      ([uid]) => {
        localStorage.setItem(
          `nihongo:mock-test:progress:${uid}`,
          JSON.stringify({ v: 1, level: "N5", seed: "cu6", startedAt: Date.now(), answers: { "v-r:vocab:1": 0, "v-m:vocab:20": 1 }, plays: {}, section: 0, sig: "1a2b3c4d" }),
        );
        localStorage.setItem(
          `nihongo:mock-test:history:${uid}`,
          JSON.stringify([
            { level: "N5", seed: "cu7", startedAt: 1, finishedAt: 2, answers: { "v-m:vocab:20": 1 }, plays: {}, correct: 20, total: 32, timedOut: false, sig: "1a2b3c4d", sections: [{ id: "vocab", correct: 8, total: 12 }] },
          ]),
        );
      },
      [USER_ID],
    );
    await page.goto("/thi-thu");
    await expect(page.getByTestId("mock-notice")).toContainText("Đề đã thay đổi");
    await expect(page.getByRole("button", { name: "Bắt đầu" })).toBeEnabled();
    await page.getByTestId("mock-history").getByRole("button", { name: "Xem lại" }).click();
    await expect(page.getByTestId("mock-notice")).toContainText("20/32");
    await expect(page.getByTestId("review-question")).toHaveCount(0);
  });

  test("luyện phần yếu: bài ngắn có đúng/sai ngay, không đồng hồ, không ghi lịch sử; câu sai vào danh sách ôn lại", async ({ page }) => {
    await fakeSpeech(page);
    await mockContent(page);
    await loginAndWaitHome(page);
    await startN5(page);
    expect(await answerSection(page, true)).toBe(12);
    await page.getByRole("button", { name: "Phần sau" }).click();
    expect(await answerSection(page, false)).toBe(8);
    const dialog = await submit(page);
    await dialog.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByTestId("mock-total")).toContainText("Đúng 12/32");

    // Câu sai của đề thi đã vào danh sách ôn lại (ngữ pháp 8 câu); nút ôn lại hiện ở phiếu điểm.
    const MKEY = `nihongo:mistakes:${USER_ID}`;
    const mistakes = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "[]") as { id: string; source: string }[], MKEY);
    expect(mistakes).toHaveLength(8);
    expect(mistakes.every((m) => m.source === "mock")).toBe(true);
    await expect(page.getByTestId("mistakes-review-link")).toHaveAttribute("href", "/on-loi-sai");

    // Luyện phần yếu (ngữ pháp, 10 điểm có bài tập => 10 câu).
    const advice = page.getByTestId("mock-advice");
    await expect(advice).toContainText("Ngữ pháp");
    await advice.getByTestId("mock-practice").click();
    await expect(page.getByText("1 / 10")).toBeVisible();
    await expect(page.getByTestId("mock-clock")).toHaveCount(0);
    await axe(page);
    for (let i = 0; i < 10; i++) {
      const opts = page.getByTestId("choice-option");
      if (i === 0) {
        await opts.filter({ hasText: /^が$/ }).click();
        await expect(page.getByTestId("choice-feedback")).toContainText("Sai. Đáp án đúng: は");
        await axe(page);
      } else {
        await opts.filter({ hasText: /^は$/ }).click();
        await expect(page.getByTestId("choice-feedback")).toContainText("Đúng");
      }
      await page.getByRole("button", { name: /^(Câu tiếp|Xem kết quả)/ }).click();
    }
    await expect(page.getByTestId("practice-total")).toHaveText("Đúng 9/10 câu");
    await expect(page.getByText("Bài luyện không tính vào lịch sử thi thử.")).toBeVisible();
    await axe(page);

    // Lịch sử thi thử vẫn đúng 1 lần (bài luyện không ghi); câu sai của bài luyện vào danh sách ôn lại.
    const hist = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "[]") as unknown[], `nihongo:mock-test:history:${USER_ID}`);
    expect(hist).toHaveLength(1);
    // Câu sai của bài luyện có id theo nội dung: trùng câu đã sai ở đề thì gộp (wrongCount tăng), khác thì thêm mục.
    const after = await page.evaluate(
      (k) => JSON.parse(localStorage.getItem(k) ?? "[]") as { id: string; wrongCount: number }[],
      MKEY,
    );
    const merged = after.filter((m) => m.wrongCount === 2).length;
    expect(merged === 1 ? after.length === 8 : after.length === 9 && merged === 0).toBe(true);

    // Luyện bộ khác: bài mới.
    await page.getByRole("button", { name: "Luyện bộ khác" }).click();
    await expect(page.getByText("1 / 10")).toBeVisible();
  });

  for (const [w, h] of [
    [375, 812],
    [1440, 900],
  ] as const) {
    test(`luyện phần yếu ${w}px: không tràn ngang, ảnh`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await fakeSpeech(page);
      await mockContent(page);
      await loginAndWaitHome(page);
      await startN5(page);
      await answerSection(page, true);
      await page.getByRole("button", { name: "Phần sau" }).click();
      await answerSection(page, false);
      const dialog = await submit(page);
      await dialog.getByRole("button", { name: "Nộp bài" }).click();
      await expect(page.getByTestId("mock-practice")).toBeVisible();
      if (process.env.GROUP_C_SHOTS) await page.screenshot({ path: `${process.env.GROUP_C_SHOTS}/mock-result-practice-${w}.png`, fullPage: true });
      await page.getByTestId("mock-practice").click();
      await expect(page.getByText("1 / 10")).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await page.getByTestId("choice-option").filter({ hasText: /^が$/ }).click();
      await expect(page.getByTestId("choice-feedback")).toContainText("Sai");
      if (process.env.GROUP_C_SHOTS) await page.screenshot({ path: `${process.env.GROUP_C_SHOTS}/mock-practice-${w}.png`, fullPage: true });
      for (const o of await page.getByTestId("choice-option").all()) expect((await o.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    });
  }

  test("phiếu điểm ở 375px: tiêu đề tối đa 2 dòng, không chồng lên con dấu", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await fakeSpeech(page);
    await mockContent(page);
    await loginAndWaitHome(page);
    await startN5(page);
    expect(await answerSection(page, true)).toBe(12);
    await page.getByRole("button", { name: "Phần sau" }).click();
    expect(await answerSection(page, false)).toBe(8);
    await page.getByRole("button", { name: "Phần sau" }).click();
    expect(await answerSection(page, true)).toBe(6);
    await page.getByRole("button", { name: "Phần sau" }).click();
    expect(await answerSection(page, true)).toBe(6);
    const dialog = await submit(page);
    await dialog.getByRole("button", { name: "Nộp bài" }).click();
    const total = page.getByTestId("mock-total");
    await expect(total).toHaveText("Đúng 24/32 câu (75%)");
    await page.screenshot({ path: process.env.MOCK_SHOT_DIR ? `${process.env.MOCK_SHOT_DIR}/pass-375.png` : undefined });
    const hb = (await total.boundingBox())!;
    const sb = (await page.getByTestId("mock-stamp").boundingBox())!;
    const lh = await total.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
    const m = {
      h: hb.height,
      lh,
      overlap: hb.x < sb.x + sb.width && hb.x + hb.width > sb.x && hb.y < sb.y + sb.height && hb.y + hb.height > sb.y,
    };
    expect(m.h).toBeLessThanOrEqual(2 * m.lh + 1);
    expect(m.overlap).toBe(false);
  });

  test("phiếu điểm ở 375px: dấu がんばれ nằm trên một dòng", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await mockContent(page);
    await loginAndWaitHome(page);
    await startN5(page);
    const dialog = await submit(page);
    await dialog.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByTestId("mock-total")).toHaveText("Đúng 0/32 câu (0%)");
    const glyph = page.locator('[data-testid="mock-stamp"] [data-glyph]');
    await expect(glyph).toHaveAttribute("data-glyph", "がんばれ");
    // Một dòng: bề rộng chữ không vượt vùng nội dung của dấu, và không cho xuống dòng.
    const m = await glyph.evaluate((el) => {
      const after = getComputedStyle(el, "::after");
      const cs = getComputedStyle(el);
      const ctx = document.createElement("canvas").getContext("2d")!;
      ctx.font = `${after.fontWeight} ${after.fontSize} ${after.fontFamily}`;
      const text = ctx.measureText(el.getAttribute("data-glyph") ?? "").width;
      const room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      return { text, room, ws: after.whiteSpace };
    });
    expect(m.text).toBeLessThanOrEqual(m.room);
    expect(m.ws).toBe("nowrap");
  });

  test("nộp khi còn câu chưa làm: hộp xác nhận nêu số câu, câu trống tính sai", async ({ page }) => {
    await mockContent(page);
    await loginAndWaitHome(page);
    await startN5(page);
    const dialog = await submit(page);
    await expect(dialog.getByTestId("confirm-text")).toContainText("Bạn còn 32 câu chưa làm");
    await dialog.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByTestId("mock-total")).toHaveText("Đúng 0/32 câu (0%)");
    await expect(page.getByText("Có 32 câu chưa làm, tính là sai.")).toBeVisible();
    await expect(page.locator('[data-testid="review-question"][data-outcome="blank"]')).toHaveCount(32);
    await expect(page.getByText("Bạn chưa chọn đáp án cho câu này.").first()).toBeVisible();
  });

  test("tải lại giữa chừng giữ đáp án và đề; có cảnh báo rời trang", async ({ page }) => {
    await mockContent(page);
    await loginAndWaitHome(page);
    await startN5(page);
    const first = page.getByTestId("mock-question").first();
    const legendBefore = await first.locator("legend").innerText();
    const correct = correctOf(legendBefore);
    await first.getByText(correct, { exact: true }).click();
    await expect(first.getByRole("radio", { name: correct })).toBeChecked();
    await goSection(page, /Phần 2: Ngữ pháp/);

    const dialogs: string[] = [];
    page.on("dialog", (d) => {
      dialogs.push(d.type());
      void d.accept();
    });
    await page.reload();
    expect(dialogs).toContain("beforeunload");

    // Quay lại đúng phần 2; phần 1 vẫn giữ nguyên đề và đáp án đã chọn.
    await expect(page.getByRole("heading", { level: 1, name: /Phần 2\/4/ })).toBeVisible();
    await goSection(page, /Phần 1: Từ vựng.*đã làm 1\/12/);
    const firstAgain = page.getByTestId("mock-question").first();
    expect(await firstAgain.locator("legend").innerText()).toBe(legendBefore);
    await expect(firstAgain.getByRole("radio", { name: correct })).toBeChecked();
    const t = (await page.getByTestId("mock-clock").innerText()).split(":").map(Number);
    expect(t[0] * 60 + t[1]).toBeLessThanOrEqual(40 * 60);
  });

  test("mở lại khi đã quá 40 phút thì nộp luôn", async ({ page }) => {
    await mockContent(page);
    await loginAndWaitHome(page);
    await startN5(page);
    // Lùi giờ bắt đầu của bài đang làm (giữ nguyên seed và chữ ký đề).
    await page.evaluate(
      ([uid]) => {
        const k = `nihongo:mock-test:progress:${uid}`;
        const p = JSON.parse(localStorage.getItem(k) ?? "{}");
        localStorage.setItem(k, JSON.stringify({ ...p, startedAt: Date.now() - 41 * 60 * 1000 }));
      },
      [USER_ID],
    );
    page.on("dialog", (d) => void d.accept());
    await page.goto("/thi-thu");
    await expect(page.getByTestId("mock-total")).toHaveText("Đúng 0/32 câu (0%)");
    await expect(page.getByText("Đã hết 40 phút, bài được tự động nộp.")).toBeVisible();
    // Bài dở đã xóa, lịch sử ghi nhận hết giờ.
    await page.getByRole("button", { name: "Về màn bắt đầu" }).click();
    await expect(page.getByTestId("mock-history")).toContainText("(hết giờ)");
  });

  test("nội dung đã đổi: bài đang làm cũ (không khớp chữ ký) không mở lại, báo ngắn và cho làm đề mới", async ({ page }) => {
    await mockContent(page);
    await loginAndWaitHome(page);
    await page.evaluate(
      ([uid]) => {
        localStorage.setItem(
          `nihongo:mock-test:progress:${uid}`,
          JSON.stringify({ v: 1, level: "N5", seed: "doi", startedAt: Date.now(), answers: { "v-r:vocab:1": 0 }, plays: {}, section: 0, sig: "00000000" }),
        );
      },
      [USER_ID],
    );
    await page.goto("/thi-thu");
    await expect(page.getByTestId("mock-notice")).toContainText("Đề đã thay đổi do cập nhật nội dung");
    await expect(page.getByRole("button", { name: "Bắt đầu" })).toBeEnabled();
    const left = await page.evaluate(([uid]) => localStorage.getItem(`nihongo:mock-test:progress:${uid}`), [USER_ID]);
    expect(left).toBeNull();
  });

  test("nội dung đã đổi: xem lại lịch sử cũ chỉ hiện điểm đã lưu", async ({ page }) => {
    await mockContent(page);
    await loginAndWaitHome(page);
    await page.evaluate(
      ([uid]) => {
        localStorage.setItem(
          `nihongo:mock-test:history:${uid}`,
          JSON.stringify([
            { level: "N5", seed: "cu", startedAt: 1, finishedAt: 2, answers: {}, plays: {}, correct: 20, total: 32, timedOut: false, sections: [] },
          ]),
        );
      },
      [USER_ID],
    );
    await page.goto("/thi-thu");
    await page.getByTestId("mock-history").getByRole("button", { name: "Xem lại" }).click();
    await expect(page.getByTestId("mock-notice")).toContainText("Không xem lại chi tiết được vì nội dung đã cập nhật");
    await expect(page.getByTestId("mock-notice")).toContainText("20/32");
    await expect(page.getByTestId("review-question")).toHaveCount(0);
  });

  test("hết giờ trong lúc làm: đồng hồ báo mốc 5 phút, 1 phút rồi tự nộp", async ({ page }) => {
    await mockContent(page);
    await loginAndWaitHome(page);
    await page.goto("/thi-thu");
    await expect(page.getByRole("button", { name: "Bắt đầu" })).toBeEnabled();
    await page.clock.install();
    await page.getByRole("button", { name: "Bắt đầu" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /Phần 1\/4/ })).toBeVisible();
    await answerSection(page, true);

    const status = page.getByRole("status").filter({ hasText: /^Còn/ });
    await page.clock.fastForward("35:05");
    await expect(page.getByTestId("mock-clock")).toHaveText(/^04:[2-5][0-9]$/);
    await expect(status).toHaveText("Còn 5 phút.");
    await page.clock.fastForward("03:55");
    await expect(status).toHaveText("Còn 1 phút.");
    await page.clock.fastForward("01:05");
    await expect(page.getByTestId("mock-total")).toHaveText("Đúng 12/32 câu (38%)");
    await expect(page.getByText("Đã hết 40 phút, bài được tự động nộp.")).toBeVisible();
  });

  test("bài nghe thi thử: hai người nói dùng hai giọng khi máy có 2 giọng ja", async ({ page }) => {
    await fakeVoices(page, [{ name: "Kyoko giả" }, { name: "Otoya giả" }]);
    await mockContent(page);
    await loginAndWaitHome(page);
    await startN5(page);
    await goSection(page, /Phần 4: Nghe/);
    const player = page.getByTestId("mock-listening").first();
    await player.getByRole("button", { name: /Phát hội thoại/ }).click();
    await expect(player.getByRole("button", { name: /Phát hội thoại/ })).toBeVisible({ timeout: 5000 });
    const u = await utterances(page);
    expect(u).toHaveLength(2);
    expect(new Set(u.map((x) => x.voiceURI)).size).toBe(2);
    expect(u[0].voiceURI).toBe("Kyoko giả");
  });

  test("bài nghe: tối đa 2 lần phát, hết lượt thì khóa; lời thoại hiện sau khi nộp", async ({ page }) => {
    await fakeSpeech(page);
    await mockContent(page);
    await loginAndWaitHome(page);
    await startN5(page);
    await goSection(page, /Phần 4: Nghe/);
    const player = page.getByTestId("mock-listening").first();
    await expect(player.getByTestId("plays-left")).toHaveText("Còn 2/2 lần nghe");
    const play = player.getByRole("button", { name: /Phát hội thoại/ });
    await expect(play).toBeEnabled();
    await play.click();
    await expect(player.getByTestId("plays-left")).toHaveText("Còn 1/2 lần nghe");
    await expect(player.getByRole("button", { name: /Phát hội thoại/ })).toBeVisible({ timeout: 5000 });
    expect(await spokenCount(page)).toBe(2);
    await player.getByRole("button", { name: /Phát hội thoại/ }).click();
    await expect(player.getByRole("button", { name: /Hết lượt nghe/ })).toBeDisabled({ timeout: 5000 });
    await expect(player.getByTestId("plays-left")).toHaveText("Còn 0/2 lần nghe");
    expect(await spokenCount(page)).toBe(4);
    // Bài thứ hai vẫn còn đủ lượt.
    await expect(page.getByTestId("mock-listening").nth(1).getByTestId("plays-left")).toHaveText("Còn 2/2 lần nghe");
    // Tải lại: số lượt đã dùng vẫn được giữ.
    page.on("dialog", (d) => void d.accept());
    await page.reload();
    await goSection(page, /Phần 4: Nghe/);
    await expect(page.getByTestId("mock-listening").first().getByTestId("plays-left")).toHaveText("Còn 0/2 lần nghe");
  });

  test("không có giọng Nhật: thông báo dự phòng ở phần Nghe", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "speechSynthesis", { configurable: true, value: undefined });
    });
    await mockContent(page);
    await loginAndWaitHome(page);
    await startN5(page);
    await goSection(page, /Phần 4: Nghe/);
    await expect(page.getByText("Thiết bị chưa có giọng tiếng Nhật").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Phát hội thoại/ })).toHaveCount(0);
    await axe(page);
  });

  for (const [w, h] of [
    [1280, 800],
    [375, 812],
  ] as const) {
    test(`đang thi ${w}px: axe sạch, không tràn ngang, vùng bấm đủ lớn`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await fakeSpeech(page);
      await mockContent(page);
      await loginAndWaitHome(page);
      await startN5(page);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await axe(page);
      const box = await page.getByTestId("mock-question").first().locator("label").first().boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
      await goSection(page, /Phần 3: Đọc/);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await axe(page);
      await goSection(page, /Phần 4: Nghe/);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await axe(page);
      // Kết quả ở cùng cỡ màn hình.
      const dialog = await submit(page);
      await dialog.getByRole("button", { name: "Nộp bài" }).click();
      await expect(page.getByTestId("mock-total")).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await axe(page);
    });
  }

  test("radio dùng được bằng bàn phím và có nhãn đúng", async ({ page }) => {
    await mockContent(page);
    await loginAndWaitHome(page);
    await startN5(page);
    const q = page.getByTestId("mock-question").first();
    await expect(q.getByRole("radio")).toHaveCount(4);
    await q.getByRole("radio").first().focus();
    await page.keyboard.press("ArrowDown");
    await expect(q.getByRole("radio").nth(1)).toBeChecked();
    // fieldset có tên từ legend
    await expect(page.getByRole("group", { name: /^Câu 1\./ })).toHaveCount(1);
  });
});

test("thi thử, phần Nghe dùng file giọng nhân vật: giữ giới hạn 2 lần, credit, không dùng giọng máy", async ({ page }) => {
  await fakeSpeech(page);
  await fakeAudio(page);
  const texts = ["いらっしゃいませ。", "パンをください。"];
  await routeManifest(page, {
    "l-a": { speakers: ["a", "b"], texts },
    "l-b": { speakers: ["a", "b"], texts },
    "l-c": { speakers: ["a", "b"], texts },
  });
  await mockContent(page);
  await loginAndWaitHome(page);
  await startN5(page);
  await goSection(page, /Phần 4: Nghe/);
  const player = page.getByTestId("mock-listening").first();
  await expect(player.getByTestId("voice-credit")).toHaveText("Giọng: VOICEVOX:春日部つむぎ · VOICEVOX:玄野武宏");
  await expect(player.getByTestId("plays-left")).toHaveText("Còn 2/2 lần nghe");
  await player.getByRole("button", { name: /Phát hội thoại/ }).click();
  await expect(player.getByTestId("plays-left")).toHaveText("Còn 1/2 lần nghe");
  await expect.poll(async () => (await playedClips(page)).length).toBe(2);
  await expect(player.getByRole("button", { name: /Phát hội thoại/ })).toBeVisible({ timeout: 5000 });
  await player.getByRole("button", { name: /Phát hội thoại/ }).click();
  await expect(player.getByRole("button", { name: /Hết lượt nghe/ })).toBeDisabled({ timeout: 5000 });
  await expect(player.getByTestId("plays-left")).toHaveText("Còn 0/2 lần nghe");
  const clips = await playedClips(page);
  expect(clips).toHaveLength(4);
  expect(clips.every((c) => c.rate === 0.95 && c.preservesPitch && /^\/audio\/vv\/a\/l-[abc]\/[01]\.mp3$/.test(c.src))).toBe(true);
  expect(await spokenCount(page)).toBe(0);
});

test.describe("Thi thử khi token hết hạn và không làm mới được (userId từ AuthGuard)", () => {
  test("tải lại /thi-thu: không về đăng nhập, bài làm dở được mở lại, không có khóa :local", async ({ page }) => {
    test.setTimeout(120_000);
    await mockContent(page);
    await loginAndWaitHome(page);
    await startN5(page);
    const first = page.getByTestId("mock-question").first();
    const correct = correctOf(await first.locator("legend").innerText());
    await first.getByText(correct, { exact: true }).click();
    await expect(first.getByRole("radio", { name: correct })).toBeChecked();
    const progressKey = `nihongo:mock-test:progress:${USER_ID}`;
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("nihongo:mock-test:")))).toEqual([progressKey]);

    await expireSessionKeepingShell(page, ["/thi-thu"]);
    page.on("dialog", (d) => void d.accept());
    await page.goto("/thi-thu");

    // Vẫn ở /thi-thu và mở lại đúng bài đang làm (khóa tiến độ gắn userId của guard).
    await expect(page.getByRole("heading", { level: 1, name: /Phần 1\/4/ })).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/thi-thu$/);
    await expect(page.getByRole("radio", { name: correct }).first()).toBeChecked();
    // Chọn thêm một câu: tiến độ ghi vào khóa của userId, không có khóa nào kết thúc bằng :local.
    const second = page.getByTestId("mock-question").nth(1);
    await second.getByText(correctOf(await second.locator("legend").innerText()), { exact: true }).click();
    await expect.poll(() => page.evaluate((k) => Object.keys(JSON.parse(localStorage.getItem(k) ?? "{}").answers ?? {}).length, progressKey)).toBeGreaterThanOrEqual(2);
    const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("nihongo:mock-test:")));
    expect(keys).toEqual([progressKey]);
    expect(keys.some((k) => k.endsWith(":local"))).toBe(false);
  });
});
