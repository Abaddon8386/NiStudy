import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

// "Chạm từ": chạm cụm furigana ở /doc/[id] và lời thoại /nghe/[id] để tra nghĩa, Hán Việt; lưu từ.

const USER_ID = "00000000-0000-4000-8000-000000000001";
const SHOTS = process.env.LOOKUP_SHOTS;

const question = (n: number) => ({
  prompt_ja: `しつもん${n}`,
  prompt_ruby: `しつもん${n}`,
  prompt_vi: `Câu hỏi ${n}?`,
  choices: ["a", "b", "c", "d"],
  choices_vi: ["A", "B", "C", "D"],
  answer: 0,
  explain_vi: "Giải thích.",
});
const base = {
  level: "N5",
  sort: 1,
  topic: "chủ đề",
  scene_vi: null,
  glossary: [],
  questions: [question(1), question(2), question(3)],
  title_ja: "私の名前",
  title_ruby: "私[わたし]の 名前[なまえ]",
};
const ROWS = [
  {
    ...base,
    id: "doc-a",
    kind: "reading",
    title: "Bài đọc A",
    speakers: [],
    paragraphs: [
      [
        { speaker: "", ja: "私は学生です。", ruby: "私[わたし]は学生[がくせい]です。", vi: "Tôi là sinh viên." },
        { speaker: "", ja: "猫が来ました。", ruby: "猫[ねこ]が来[き]ました。", vi: "Con mèo đến." },
        { speaker: "", ja: "食べ物です。", ruby: "食[た]べ物[もの]です。", vi: "Là đồ ăn." },
      ],
    ],
  },
  {
    ...base,
    id: "nghe-a",
    kind: "listening",
    title: "Bài nghe A",
    scene_vi: "Cảnh.",
    speakers: [
      { id: "a", name: "てんいん", name_vi: "Nhân viên" },
      { id: "b", name: "ミン", name_vi: "Minh" },
    ],
    paragraphs: [[{ speaker: "a", ja: "百円です。", ruby: "百円[ひゃくえん]です。", vi: "Một trăm yên ạ." }]],
  },
  {
    ...base,
    id: "nghe-b",
    kind: "listening",
    title: "Bài nghe B",
    scene_vi: "Cảnh.",
    speakers: [
      { id: "a", name: "てんいん", name_vi: "Nhân viên" },
      { id: "b", name: "ミン", name_vi: "Minh" },
    ],
    paragraphs: [
      [
        { speaker: "a", ja: "学生の猫です。", ruby: "学生[がくせい]の 猫[ねこ]です。", vi: "Mèo của sinh viên." },
        { speaker: "b", ja: "来週来ます。", ruby: "来週[らいしゅう] 来[き]ます。", vi: "Tuần sau đến." },
      ],
    ],
  },
];

const VOCAB = [
  {
    card_id: "vocab:1",
    word: "学生",
    reading: "がくせい",
    meaning_vi: "sinh viên",
    example_ja: "私[わたし]は 学生[がくせい]です。",
    example_vi: "Tôi đang học đại học.",
  },
  { card_id: "vocab:2", word: "来る", reading: "くる", meaning_vi: "đến" },
  { card_id: "vocab:3", word: "来週", reading: "らいしゅう", meaning_vi: "tuần sau" },
  { card_id: "vocab:4", word: "食べる", reading: "たべる", meaning_vi: "ăn" },
  { card_id: "vocab:5", word: "食べ物", reading: "たべもの", meaning_vi: "đồ ăn" },
];
const KANJI = [
  { card_id: "kanji:学", kanji: "学", han_viet_main: "học", meaning_vi: "học tập", on_readings: ["ガク"], kun_readings: ["まな.ぶ"] },
  { card_id: "kanji:生", kanji: "生", han_viet_main: "sinh", meaning_vi: "sống, sinh ra", on_readings: ["セイ"], kun_readings: [] },
  { card_id: "kanji:来", kanji: "来", han_viet_main: "lai", meaning_vi: "đến", on_readings: ["ライ"], kun_readings: ["く.る"] },
];
const CARDS = [
  { id: "vocab:1", kind: "vocab", level: "N5" },
  { id: "kanji:学", kind: "kanji", level: "N5" },
  { id: "kanji:生", kind: "kanji", level: "N4" },
  { id: "vocab:2", kind: "vocab", level: "N5" },
  { id: "vocab:3", kind: "vocab", level: "N5" },
  { id: "vocab:4", kind: "vocab", level: "N5" },
  { id: "vocab:5", kind: "vocab", level: "N5" },
  { id: "kanji:来", kind: "kanji", level: "N5" },
];

interface Ctl {
  vocabCalls: number;
  failVocab: boolean;
  delayVocabMs: number;
  cardStatesCalls: number;
}

async function setup(page: Page, vp = { width: 1280, height: 800 }) {
  await page.setViewportSize(vp);
  const ctl: Ctl = { vocabCalls: 0, failVocab: false, delayVocabMs: 0, cardStatesCalls: 0 };
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/reading_passages**", (r) => {
    const url = new URL(r.request().url());
    const id = url.searchParams.get("id");
    const kind = url.searchParams.get("kind");
    let rows = ROWS.slice();
    if (id) rows = rows.filter((x) => `eq.${x.id}` === id);
    if (kind) rows = rows.filter((x) => `eq.${x.kind}` === kind);
    if ((r.request().headers()["accept"] ?? "").includes("vnd.pgrst.object")) {
      return rows[0]
        ? r.fulfill({ contentType: "application/vnd.pgrst.object+json", json: rows[0] })
        : r.fulfill({ status: 406, contentType: "application/json", json: { code: "PGRST116", message: "0 rows" } });
    }
    return r.fulfill({ json: rows });
  });
  await page.route("**/rest/v1/reading_attempts**", (r) => r.fulfill({ json: [] }));
  await page.route("**/rest/v1/card_states**", (r) => {
    ctl.cardStatesCalls++;
    return r.fulfill({ json: [] });
  });
  await page.route("**/rest/v1/cards**", (r) => r.fulfill({ json: CARDS }));
  await page.route("**/rest/v1/vocab_details**", async (r) => {
    ctl.vocabCalls++;
    if (ctl.failVocab) return r.abort("failed");
    if (ctl.delayVocabMs) await new Promise((res) => setTimeout(res, ctl.delayVocabMs));
    return r.fulfill({ json: VOCAB });
  });
  await page.route("**/rest/v1/kanji_details**", (r) => r.fulfill({ json: KANJI }));
  await loginAndWaitHome(page);
  return ctl;
}

const hit = (page: Page, base: string) => page.getByRole("button", { name: new RegExp(`^${base}`) });
const sheet = (page: Page) => page.getByTestId("lookup-sheet");

async function axe(page: Page) {
  await page.waitForTimeout(500);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
}
async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()?.width}.png` });
}

test.describe("Chạm từ", () => {
  test("bài đọc: cụm khớp vocab hiện nghĩa, cấp, Hán Việt HOA của từng kanji; chưa tải dữ liệu trước khi chạm", async ({ page }) => {
    const ctl = await setup(page);
    await page.goto("/doc/doc-a");
    await expect(page.getByText("Chạm vào chữ có furigana để tra nghĩa.")).toBeVisible();
    expect(ctl.vocabCalls).toBe(0);
    const statesBefore = ctl.cardStatesCalls;

    await hit(page, "学生").click();
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page)).toContainText("学生");
    await expect(sheet(page)).toContainText("がくせい");
    await expect(sheet(page).getByRole("region", { name: "Từ vựng" })).toContainText("sinh viên");
    await expect(sheet(page).getByRole("region", { name: "Từ vựng" })).toContainText("N5");
    const kanji = sheet(page).getByRole("region", { name: "Kanji" });
    await expect(kanji).toContainText("HỌC");
    await expect(kanji).toContainText("học tập");
    await expect(kanji).toContainText("SINH");
    await expect(kanji).toContainText("N4");
    await expect(kanji).toContainText("ガク、まな(ぶ)");
    // Tra từ không đọc tiến độ người học.
    expect(ctl.cardStatesCalls).toBe(statesBefore);
    await axe(page);
    await shot(page, "doc-match");
    // Bấm lại cụm khác sau khi đóng: dữ liệu đã cache, không tải lại.
    await page.getByRole("button", { name: "Đóng" }).click();
    await expect(sheet(page)).toBeHidden();
    await hit(page, "猫").click();
    expect(ctl.vocabCalls).toBe(1);
  });

  test("okurigana: 来[き]ました hiện 来る trong 'Từ có chữ này', bỏ 来週 (có kanji)", async ({ page }) => {
    await setup(page);
    await page.goto("/doc/doc-a");
    await hit(page, "来").click();
    const rel = sheet(page).getByRole("region", { name: "Từ có chữ này" });
    await expect(rel).toBeVisible();
    await expect(rel.getByTestId("lookup-related")).toHaveCount(1);
    await expect(rel).toContainText("来る");
    await expect(rel).toContainText("くる");
    await expect(rel).toContainText("đến");
    await expect(rel).not.toContainText("来週");
    await expect(sheet(page).getByRole("region", { name: "Kanji" })).toContainText("ライ、く(る)");
    await shot(page, "doc-related");
    await axe(page);
  });

  test("okurigana giữa kanji: 食[た]べ物[もの] hiện 食べ物 trong 'Từ có chữ này', xếp trước 食べる không khớp trail", async ({ page }) => {
    await setup(page);
    await page.goto("/doc/doc-a");
    await hit(page, "食").click();
    const rel = sheet(page).getByRole("region", { name: "Từ có chữ này" });
    const items = rel.getByTestId("lookup-related");
    await expect(items).toHaveCount(2);
    await expect(items.first()).toContainText("食べる");
    await expect(rel).toContainText("食べ物");
    await expect(rel).toContainText("đồ ăn");
    // Từ liên quan không kèm câu ví dụ.
    await expect(sheet(page).getByTestId("lookup-example")).toHaveCount(0);
  });

  test("chạm 物 trong 食[た]べ物[もの] hiện 食べ物 trong 'Từ có chữ này'", async ({ page }) => {
    await setup(page);
    await page.goto("/doc/doc-a");
    await hit(page, "物").click();
    const rel = sheet(page).getByRole("region", { name: "Từ có chữ này" });
    await expect(rel).toContainText("食べ物");
    await expect(rel).toContainText("đồ ăn");
  });

  test("từ khớp chính xác có ví dụ: furigana + bản dịch + nút phát âm; từ không có ví dụ thì không hiện", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __spoken: string[] };
      w.__spoken = [];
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
          speak: (u: { text: string; lang: string; onend?: () => void }) => {
            w.__spoken.push(`${u.lang}|${u.text}`);
            setTimeout(() => u.onend?.(), 50);
          },
          cancel: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
        },
      });
    });
    await setup(page);
    await page.goto("/doc/doc-a");
    await hit(page, "学生").click();
    const ex = sheet(page).getByTestId("lookup-example");
    await expect(ex).toBeVisible();
    await expect(ex.locator("ruby")).toHaveCount(2);
    await expect(ex).toContainText("Tôi đang học đại học.");
    await expect(ex.locator("[role=button]")).toHaveCount(0);
    await ex.getByRole("button").click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)).toContain("ja-JP|わたしは がくせいです。");
    await shot(page, "doc-example");
    await axe(page);
    await page.getByRole("button", { name: "Đóng" }).click();
    await hit(page, "来").click();
    await expect(sheet(page).getByTestId("lookup-example")).toHaveCount(0);
  });

  test("375px: mục 'Từ có chữ này' không tràn ngang", async ({ page }) => {
    await setup(page, { width: 375, height: 812 });
    await page.goto("/doc/doc-a");
    await hit(page, "来").click();
    await expect(sheet(page).getByRole("region", { name: "Từ có chữ này" })).toContainText("来る");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await shot(page, "doc-related");
  });

  test("cụm không có trong dữ liệu: chỉ cách đọc và câu 'Chưa có trong từ điển của NiStudy.'", async ({ page }) => {
    await setup(page);
    await page.goto("/doc/doc-a");
    await hit(page, "猫").click();
    await expect(sheet(page)).toContainText("ねこ");
    await expect(sheet(page).getByText("Chưa có trong từ điển của NiStudy.")).toBeVisible();
    await expect(sheet(page).getByTestId("lookup-save")).toHaveCount(0);
    await shot(page, "doc-nomatch");
  });

  test("bàn phím: focus tới cụm, Enter mở, focus vào bảng, Esc đóng và trả focus về cụm", async ({ page }) => {
    await setup(page);
    await page.goto("/doc/doc-a");
    const h = hit(page, "学生");
    await h.focus();
    await expect(h).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page).getByText("sinh viên")).toBeVisible();
    expect(await page.evaluate(() => !!document.activeElement?.closest("dialog"))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toBeHidden();
    await expect(h).toBeFocused();
  });

  test("bàn phím: roving tabindex, một cụm tabindex=0 cho cả bài, mũi tên/End chuyển cụm, Tab đi ra khỏi vùng", async ({ page }) => {
    await setup(page);
    await page.goto("/doc/doc-a");
    const hits = page.locator(".ruby-hit");
    const zero = page.locator('.ruby-hit[tabindex="0"]');
    await expect(hits.first()).toBeVisible();
    expect(await hits.count()).toBeGreaterThan(2);
    await expect(zero).toHaveCount(1);
    await expect(hits.first()).toHaveAttribute("tabindex", "0");
    await page.getByRole("button", { name: "Bản dịch" }).focus();
    await page.keyboard.press("Tab");
    await expect(hits.first()).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(hits.nth(1)).toBeFocused();
    await expect(zero).toHaveCount(1);
    await expect(hits.nth(1)).toHaveAttribute("tabindex", "0");
    await page.keyboard.press("End");
    await expect(hits.last()).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(hits.last()).toBeFocused();
    await page.keyboard.press("Home");
    await expect(hits.first()).toBeFocused();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await expect(sheet(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toBeHidden();
    await expect(hits.last()).toBeFocused();
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement?.classList.contains("ruby-hit"))).toBe(false);
    // Shift+Tab quay lại đúng cụm gần nhất.
    await page.keyboard.press("Shift+Tab");
    await expect(hits.last()).toBeFocused();
    // Tắt furigana: Ruby render lại, vẫn đúng một tabindex=0.
    await page.getByRole("button", { name: "Furigana" }).click();
    await expect(page.locator("ruby")).toHaveCount(0);
    await expect(zero).toHaveCount(1);
  });

  test("bài nghe: roving tabindex qua nhiều câu, mũi tên/Home/End, Enter/Escape, ẩn rồi hiện lại", async ({ page }) => {
    await setup(page);
    await page.goto("/nghe/nghe-b");
    const toggle = page.getByRole("button", { name: "Lời thoại" });
    await toggle.click();
    const hits = page.locator(".ruby-hit");
    const zero = page.locator('.ruby-hit[tabindex="0"]');
    await expect(hits.first()).toBeVisible();
    const count = await hits.count();
    expect(count).toBeGreaterThanOrEqual(3);
    // Ít nhất 2 câu khác nhau có cụm furigana.
    const sentenceIds = await hits.evaluateAll((els) => els.map((e) => e.closest('[id^="ls-"]')?.id ?? ""));
    expect(new Set(sentenceIds).size).toBeGreaterThanOrEqual(2);
    expect(sentenceIds[0]).not.toBe(sentenceIds[count - 1]);
    await expect(zero).toHaveCount(1);
    await expect(hits.first()).toHaveAttribute("tabindex", "0");

    await hits.first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(hits.nth(1)).toBeFocused();
    await expect(zero).toHaveCount(1);
    await expect(hits.nth(1)).toHaveAttribute("tabindex", "0");
    // Đi qua ranh giới câu: tìm cụm đầu tiên thuộc câu sau.
    const firstOfNext = sentenceIds.findIndex((id) => id !== sentenceIds[0]);
    expect(firstOfNext).toBeGreaterThan(0);
    for (let i = 1; i < firstOfNext; i++) await page.keyboard.press("ArrowRight");
    await expect(hits.nth(firstOfNext)).toBeFocused();
    await expect(zero).toHaveCount(1);
    await expect(hits.nth(firstOfNext)).toHaveAttribute("tabindex", "0");

    await page.keyboard.press("End");
    await expect(hits.last()).toBeFocused();
    await expect(hits.last()).toHaveAttribute("tabindex", "0");
    await page.keyboard.press("Home");
    await expect(hits.first()).toBeFocused();
    await expect(zero).toHaveCount(1);

    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await expect(sheet(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toBeHidden();
    await expect(hits.last()).toBeFocused();

    // Ẩn rồi hiện lại lời thoại: vẫn đúng một tabindex=0.
    await toggle.click();
    await expect(hits).toHaveCount(0);
    await toggle.click();
    await expect(hits.first()).toBeVisible();
    await expect(zero).toHaveCount(1);
  });

  test("bấm ra ngoài bảng thì đóng; chạm cụm không làm hiện bản dịch câu, nút Dịch vẫn hoạt động", async ({ page }) => {
    await setup(page);
    await page.goto("/doc/doc-a");
    await hit(page, "学生").click();
    await expect(sheet(page)).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(sheet(page)).toBeHidden();
    await expect(page.getByText("Tôi là sinh viên.")).toHaveCount(0);
    await page.getByRole("button", { name: /^Dịch câu: 私/ }).click();
    await expect(page.getByText("Tôi là sinh viên.")).toBeVisible();
  });

  test("Lưu từ từ bảng tra: có ở /da-luu, bỏ lưu được", async ({ page }) => {
    await setup(page);
    await page.goto("/doc/doc-a");
    await hit(page, "学生").click();
    const save = sheet(page).getByRole("button", { name: "Lưu từ: 学生" });
    await save.click();
    await expect(sheet(page).getByRole("button", { name: "Đã lưu: 学生" })).toHaveAttribute("aria-pressed", "true");
    await sheet(page).getByRole("button", { name: "Lưu từ: 学" }).click();
    await expect(sheet(page).getByRole("button", { name: "Đã lưu: 学", exact: true })).toBeVisible();
    const ids = await page.evaluate((k) => (JSON.parse(localStorage.getItem(k) ?? "[]") as { id: string }[]).map((i) => i.id).sort(), `nihongo:saved:${USER_ID}`);
    expect(ids).toEqual(["kanji:学", "vocab:1"]);
    await page.getByRole("button", { name: "Đóng" }).click();
    await page.goto("/da-luu");
    await expect(page.locator('[data-saved-id="vocab:1"]')).toContainText("sinh viên");
    await expect(page.locator('[data-saved-id="kanji:学"]')).toContainText("HỌC");
    await expect(page.locator('[data-saved-id="kanji:学"]')).toContainText("ガク、まな(ぶ)");
  });

  test("lỗi mạng khi tải dữ liệu: báo 'Cần mạng để tra từ.' rồi Thử lại thành công", async ({ page }) => {
    const ctl = await setup(page);
    ctl.failVocab = true;
    await page.goto("/doc/doc-a");
    await hit(page, "学生").click();
    // supabase-js thử lại GET vài lần trước khi báo lỗi (tối đa 10 giây).
    await expect(sheet(page).getByText("Cần mạng để tra từ.")).toBeVisible({ timeout: 15_000 });
    await expect(sheet(page)).toContainText("がくせい");
    await shot(page, "doc-error");
    ctl.failVocab = false;
    await sheet(page).getByRole("button", { name: "Thử lại" }).click();
    await expect(sheet(page).getByText("sinh viên")).toBeVisible();
    await expect(sheet(page).getByText("Cần mạng để tra từ.")).toHaveCount(0);
  });

  test("sau một lần lỗi mạng, mở cụm khác: không hiện lại 'Cần mạng' lúc đang tải", async ({ page }) => {
    const ctl = await setup(page);
    ctl.failVocab = true;
    await page.goto("/doc/doc-a");
    await hit(page, "学生").click();
    await expect(sheet(page).getByText("Cần mạng để tra từ.")).toBeVisible({ timeout: 15_000 });
    await sheet(page).getByRole("button", { name: "Đóng" }).click();
    await expect(sheet(page)).toBeHidden();
    ctl.failVocab = false;
    ctl.delayVocabMs = 2500;
    await hit(page, "猫").click();
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page).getByRole("status")).toHaveText("Đang tra…");
    await expect(sheet(page).getByRole("alert")).toHaveCount(0);
    await expect(sheet(page).getByRole("status")).toHaveCount(0, { timeout: 10_000 });
    await expect(sheet(page).getByRole("alert")).toHaveCount(0);
  });

  test("tắt furigana: cụm vẫn tra được", async ({ page }) => {
    await setup(page);
    await page.goto("/doc/doc-a");
    await page.getByRole("button", { name: "Furigana" }).click();
    await expect(page.locator("ruby")).toHaveCount(0);
    await hit(page, "学生").click();
    await expect(sheet(page).getByText("sinh viên")).toBeVisible();
  });

  test("bài nghe: chạm cụm trong lời thoại đã hiện; chữ gốc không đổi bố cục dòng", async ({ page }) => {
    await setup(page);
    await page.goto("/nghe/nghe-a");
    await page.getByRole("button", { name: "Lời thoại" }).click();
    await expect(page.getByText("Chạm vào chữ có furigana để tra nghĩa.")).toBeVisible();
    await hit(page, "百円").click();
    await expect(sheet(page)).toContainText("ひゃくえん");
    await expect(sheet(page).getByText("Chưa có trong từ điển của NiStudy.")).toBeVisible();
    await shot(page, "nghe-nomatch");
  });

  test("bố cục câu không đổi: bỏ lớp bọc cụm thì kích thước câu và vị trí cụm giữ nguyên", async ({ page }) => {
    await setup(page);
    await page.goto("/doc/doc-a");
    await expect(hit(page, "学生")).toBeVisible();
    const measure = () =>
      page.evaluate(() => {
        const sentence = document.querySelector('[data-testid="sentence"]')!;
        const rubies = [...sentence.querySelectorAll("ruby")].map((r) => {
          const b = r.getBoundingClientRect();
          return [Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, Math.round(b.width * 10) / 10, Math.round(b.height * 10) / 10];
        });
        return { h: Math.round(sentence.getBoundingClientRect().height * 10) / 10, rubies };
      });
    const withHit = await measure();
    await page.addStyleTag({ content: ".ruby-hit{display:contents !important;background:none !important}" });
    expect(await measure()).toEqual(withHit);
  });

  for (const [w, h] of [
    [375, 812],
    [1280, 800],
  ] as const) {
    test(`${w}px: bảng ${w < 640 ? "là tấm đáy" : "là hộp giữa"}, không tràn ngang, nút ≥44px, axe sạch`, async ({ page }) => {
      await setup(page, { width: w, height: h });
      await page.goto("/doc/doc-a");
      await hit(page, "学生").click();
      await expect(sheet(page).getByText("sinh viên")).toBeVisible();
      await page.waitForTimeout(300);
      const box = (await sheet(page).boundingBox())!;
      if (w < 640) {
        expect(Math.round(box.width)).toBe(w);
        expect(Math.round(box.y + box.height)).toBe(h);
      } else {
        expect(box.width).toBeLessThanOrEqual(480);
        expect(box.y + box.height).toBeLessThan(h);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      const small = await sheet(page).evaluate((d) =>
        [...d.querySelectorAll<HTMLElement>("button")]
          .map((b) => ({ t: b.textContent?.trim(), r: b.getBoundingClientRect() }))
          .filter(({ r }) => r.width < 44 || r.height < 44)
          .map(({ t, r }) => `${t} ${Math.round(r.width)}x${Math.round(r.height)}`),
      );
      expect(small).toEqual([]);
      await axe(page);
      await shot(page, "doc-sheet");
    });
  }
});
