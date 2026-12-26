import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";
import { fakeVoices, utterances } from "./voices";
import { advanceClip, fakeAudio, playedClips, routeManifest } from "./clips";

const line = (speaker: string, ja: string, ruby: string, vi: string) => ({ speaker, ja, ruby, vi });
const question = (n: number, answer: number) => ({
  prompt_ja: `しつもん${n}`,
  prompt_ruby: `しつもん${n}`,
  prompt_vi: `Câu hỏi ${n}?`,
  choices: ["ベトナム", "にほん", "ちゅうごく", "かんこく"],
  choices_vi: ["Việt Nam", "Nhật Bản", "Trung Quốc", "Hàn Quốc"],
  answer,
  explain_vi: `Giải thích câu ${n}.`,
});
const SPEAKERS = [
  { id: "a", name: "てんいん", name_vi: "Nhân viên" },
  { id: "b", name: "ミン", name_vi: "Minh" },
];
const listening = (id: string, level: string, sort: number, title: string) => ({
  id,
  kind: "listening",
  level,
  sort,
  title,
  title_ja: "コンビニで",
  title_ruby: "コンビニで",
  topic: "mua sắm",
  scene_vi: "Minh mua đồ ở cửa hàng tiện lợi gần nhà.",
  speakers: SPEAKERS,
  paragraphs: [
    [
      line("a", "いらっしゃいませ。", "いらっしゃいませ。", "Xin mời quý khách."),
      line("b", "パンをください。", "パンをください。", "Cho tôi cái bánh mì."),
    ],
    [line("a", "百円です。", "百円[ひゃくえん]です。", "Một trăm yên ạ.")],
  ],
  glossary: [
    { word: "パン", reading: "パン", vi: "bánh mì" },
    { word: "百円", reading: "ひゃくえん", vi: "một trăm yên" },
    { word: "ください", reading: "ください", vi: "xin hãy cho" },
  ],
  questions: [question(1, 0), question(2, 1), question(3, 2)],
});
const reading = (id: string) => ({
  id,
  kind: "reading",
  level: "N5",
  sort: 1,
  title: "Bài đọc A",
  title_ja: "私の名前",
  title_ruby: "私[わたし]の 名前[なまえ]",
  topic: "bản thân",
  scene_vi: null,
  speakers: [],
  paragraphs: [[line("", "私は学生です。", "私[わたし]は学生[がくせい]です。", "Tôi là sinh viên.")]],
  glossary: [],
  questions: [question(1, 0), question(2, 1), question(3, 2)],
});

type Row = ReturnType<typeof listening> | ReturnType<typeof reading>;
// Không theo thứ tự sort để kiểm tra truy vấn sắp xếp.
const ROWS: Row[] = [
  listening("nghe-n5-b", "N5", 2, "Bài nghe B"),
  listening("nghe-n5-a", "N5", 1, "Bài nghe A"),
  listening("nghe-n4-a", "N4", 1, "Bài nghe N4"),
  reading("n5-a"),
];

interface Ctl {
  bodies: { p_passage_id: string; p_study_date: string; p_answers: number[] }[];
}

async function mockListening(page: Page, opts: { profileLevel?: string } = {}) {
  const ctl: Ctl = { bodies: [] };
  const backend = await mockLoggedInBackend(page);
  if (opts.profileLevel) backend.row.level = opts.profileLevel;
  await page.route("**/rest/v1/reading_passages**", (r) => {
    const url = new URL(r.request().url());
    const select = url.searchParams.get("select") ?? "";
    const id = url.searchParams.get("id");
    const lv = url.searchParams.get("level");
    const kind = url.searchParams.get("kind");
    let rows = ROWS.slice();
    if (id) rows = rows.filter((x) => `eq.${x.id}` === id);
    if (lv) rows = rows.filter((x) => `eq.${x.level}` === lv);
    if (kind) rows = rows.filter((x) => `eq.${x.kind}` === kind);
    rows.sort((a, b) => a.sort - b.sort);
    const single = (r.request().headers()["accept"] ?? "").includes("vnd.pgrst.object");
    if (single) {
      return rows[0]
        ? r.fulfill({ contentType: "application/vnd.pgrst.object+json", json: rows[0] })
        : r.fulfill({ status: 406, contentType: "application/json", json: { code: "PGRST116", message: "0 rows" } });
    }
    if (!select.includes("paragraphs")) {
      return r.fulfill({
        json: rows.map((x) => {
          const { paragraphs, questions, glossary, scene_vi, ...rest } = x;
          void paragraphs;
          void questions;
          void glossary;
          void scene_vi;
          return rest;
        }),
      });
    }
    return r.fulfill({ json: rows });
  });
  await page.route("**/rest/v1/reading_attempts**", (r) =>
    r.fulfill({
      json: [
        { passage_id: "nghe-n5-a", study_date: "2026-11-20", correct: 2, total: 3 },
        { passage_id: "nghe-n5-a", study_date: "2026-11-25", correct: 1, total: 3 },
      ],
    }),
  );
  await page.route("**/rest/v1/rpc/submit_reading", (r) => {
    ctl.bodies.push(JSON.parse(r.request().postData() ?? "{}") as Ctl["bodies"][number]);
    return r.fulfill({ json: { status: "accepted", correct: 2, total: 3 } });
  });
  return ctl;
}

interface Spoken {
  lang: string;
  text: string;
  pitch: number;
  rate: number;
}
interface SpeechWin {
  __spoken: Spoken[];
  __cancels: number;
  __advance: () => void;
}

/** Giọng giả. `hold`: mỗi câu chỉ kết thúc khi test gọi `__advance()` (để kiểm trạng thái giữa các câu). */
async function fakeSpeech(page: Page, hold = false) {
  await page.addInitScript((hold) => {
    const w = window as unknown as SpeechWin & { __pending: { onend?: () => void }[] };
    w.__spoken = [];
    w.__cancels = 0;
    w.__pending = [];
    w.__advance = () => w.__pending.shift()?.onend?.();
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
          w.__spoken.push({ lang: u.lang, text: u.text, pitch: u.pitch, rate: u.rate });
          if (hold) w.__pending.push(u);
          else setTimeout(() => u.onend?.(), 50);
        },
        cancel: () => {
          w.__cancels++;
          w.__pending = [];
        },
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    });
  }, hold);
}

const spoken = (page: Page) => page.evaluate(() => (window as unknown as SpeechWin).__spoken);
const advance = (page: Page) => page.evaluate(() => (window as unknown as SpeechWin).__advance());
const cancels = (page: Page) => page.evaluate(() => (window as unknown as SpeechWin).__cancels);

const axe = async (page: Page) => {
  await page.waitForTimeout(700);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// Mỗi lần hiện một câu: chọn đáp án rồi bấm "Câu tiếp" (câu cuối thì dừng ở nút Nộp bài).
async function answerAll(page: Page, picks: [string, string, string]) {
  for (let i = 0; i < 3; i++) {
    await page.getByRole("group", { name: `Đáp án câu ${i + 1}` }).getByRole("button", { name: new RegExp(picks[i]) }).click();
    if (i < 2) await page.getByRole("button", { name: /^Câu tiếp/ }).click();
  }
}

const FIRST_LINE = "いらっしゃいませ。";
// Nút loa có tên truy cập trong span hidden (lang="ja") lặp lại chữ câu, nên chỉ đếm chữ đang hiện.

for (const [w, h] of [
  [1280, 800],
  [375, 812],
] as const) {
  test(`danh sách nghe ${w}px: chỉ bài nghe theo sort, số người nói, Đã làm là điểm tốt nhất, tab N4, axe sạch`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await mockListening(page);
    await loginAndWaitHome(page);
    await page.goto("/nghe");
    await expect(page.getByRole("heading", { name: "Nghe hội thoại", level: 1 })).toBeVisible();

    const items = page.getByRole("tabpanel").getByRole("listitem");
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toContainText("Bài nghe A");
    await expect(items.nth(1)).toContainText("Bài nghe B");
    await expect(items.nth(0)).toContainText("mua sắm");
    await expect(items.nth(0)).toContainText("2 người nói");
    await expect(items.nth(0)).toContainText("Đã làm 2/3");
    await expect(items.nth(1)).not.toContainText("Đã làm");
    // Bài đọc không lẫn vào danh sách nghe.
    await expect(page.getByText("Bài đọc A")).toHaveCount(0);
    expect((await items.nth(0).getByRole("link").boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await axe(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    await page.getByRole("tab", { name: "N4" }).click();
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText("Bài nghe N4");
  });
}

test("tab mặc định theo cấp hồ sơ N4; thanh bên có mục Nghe đang chọn", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockListening(page, { profileLevel: "N4" });
  await loginAndWaitHome(page);
  await page.goto("/nghe");
  await expect(page.getByRole("tab", { name: "N4" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel").getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Nghe", exact: true })).toHaveAttribute("aria-current", "page");
});

test("trang chính có ô Nghe hội thoại dẫn tới /nghe", async ({ page }) => {
  await mockListening(page);
  await page.route("**/rest/v1/rpc/get_dashboard", (r) =>
    r.fulfill({
      json: { due_count: 5, new_done_today: 0, new_per_day: 10, review_limit: 100, streak: 0, total_days: 0, xp_total: 0, xp_today: 0, median_seconds_7d: null, exam_date: null, studied_today: false },
    }),
  );
  await loginAndWaitHome(page);
  await page.getByRole("main").getByRole("link", { name: /^Nghe/ }).click();
  await expect(page).toHaveURL(/\/nghe$/);
});

test("phát hội thoại: câu phát đúng thứ tự, pitch theo người nói, Đang nói đổi, chữ không lộ, Dừng hoạt động", async ({ page }) => {
  await fakeSpeech(page, true);
  await mockListening(page);
  await loginAndWaitHome(page);
  await page.goto("/nghe/nghe-n5-a");
  await expect(page.getByText("Bối cảnh:")).toBeVisible();
  await expect(page.getByText("Minh mua đồ ở cửa hàng tiện lợi gần nhà.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Người nói" })).toContainText("てんいん");
  await expect(page.getByRole("list", { name: "Người nói" })).toContainText("Minh");

  const play = page.getByRole("button", { name: "Phát hội thoại" });
  await expect(play).toBeEnabled();
  expect((await play.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await play.click();

  const stop = page.getByRole("button", { name: "Dừng" });
  await expect(stop).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/Đang nói:/)).toContainText("てんいん");
  // Lời thoại ẩn nên không lộ chữ trong lúc nghe.
  await expect(page.getByText(FIRST_LINE).filter({ visible: true })).toHaveCount(0);
  expect(await spoken(page)).toEqual([{ lang: "ja-JP", text: FIRST_LINE, pitch: 1, rate: 0.95 }]);

  await advance(page);
  await expect(page.getByText(/Đang nói:/)).toContainText("ミン");
  await advance(page);
  await expect(page.getByText(/Đang nói:/)).toContainText("てんいん");
  expect(await spoken(page)).toEqual([
    { lang: "ja-JP", text: FIRST_LINE, pitch: 1, rate: 0.95 },
    { lang: "ja-JP", text: "パンをください。", pitch: 1.3, rate: 0.95 },
    { lang: "ja-JP", text: "ひゃくえんです。", pitch: 1, rate: 0.95 },
  ]);
  await advance(page);
  await expect(page.getByRole("button", { name: "Phát hội thoại" })).toBeVisible();
  await expect(page.getByText(/Đang nói:/)).toHaveCount(0);

  // Dừng giữa chừng: hủy, không phát tiếp.
  await page.getByRole("button", { name: "Phát hội thoại" }).click();
  await expect(page.getByRole("button", { name: "Dừng" })).toBeVisible();
  const before = await cancels(page);
  await advance(page);
  await expect(page.getByText(/Đang nói:/)).toContainText("ミン");
  const count = (await spoken(page)).length;
  await page.getByRole("button", { name: "Dừng" }).click();
  expect(await cancels(page)).toBeGreaterThan(before);
  await expect(page.getByRole("button", { name: "Phát hội thoại" })).toHaveAttribute("aria-pressed", "false");
  await advance(page);
  expect((await spoken(page)).length).toBe(count);
  await expect(page.getByText(/Đang nói:/)).toHaveCount(0);
});

test("tốc độ: chọn Chậm thì phát rate 0.75 và nhớ sau reload", async ({ page }) => {
  await fakeSpeech(page);
  await mockListening(page);
  await loginAndWaitHome(page);
  await page.goto("/nghe/nghe-n5-a");
  const slow = page.getByRole("button", { name: "Chậm" });
  const normal = page.getByRole("button", { name: "Thường" });
  await expect(normal).toHaveAttribute("aria-pressed", "true");
  await slow.click();
  await expect(slow).toHaveAttribute("aria-pressed", "true");
  await expect(normal).toHaveAttribute("aria-pressed", "false");

  await page.reload();
  await expect(page.getByRole("button", { name: "Chậm" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Phát hội thoại" }).click();
  await expect(page.getByRole("button", { name: "Phát hội thoại" })).toBeVisible();
  const s = await spoken(page);
  expect(s.length).toBe(3);
  expect(s.every((u) => u.rate === 0.75)).toBe(true);
});

test("lời thoại: ẩn mặc định, hiện/ẩn nhớ sau reload, bong bóng theo người nói, furigana và bản dịch, nút phát từng câu", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fakeSpeech(page);
  await mockListening(page);
  await loginAndWaitHome(page);
  await page.goto("/nghe/nghe-n5-a");
  const toggle = page.getByRole("button", { name: "Lời thoại" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText(FIRST_LINE).filter({ visible: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Phát âm/ })).toHaveCount(0);

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(FIRST_LINE).filter({ visible: true })).toBeVisible();
  await expect(page.locator("ruby rt").first()).toBeVisible();
  await expect(page.getByText("Xin mời quý khách.")).toHaveCount(0);

  // Người nói 1 bên trái, người nói 2 bên phải.
  const a = (await page.locator("#ls-0 > div").first().boundingBox())!;
  const b = (await page.locator("#ls-1 > div").first().boundingBox())!;
  expect(b.x + b.width / 2).toBeGreaterThan(a.x + a.width / 2);
  await expect(page.locator("#ls-0")).toContainText("てんいん · Nhân viên");
  await expect(page.locator("#ls-1")).toContainText("ミン · Minh");

  await page.getByRole("button", { name: /Bản dịch/ }).click();
  await expect(page.getByText("Xin mời quý khách.")).toBeVisible();
  await page.getByRole("button", { name: /Furigana/ }).click();
  await expect(page.locator("#ls-transcript ruby")).toHaveCount(0);

  // Phát riêng một câu: cao độ của người nói, khớp tốc độ đang chọn.
  await page.getByRole("button", { name: "Phát âm: パンをください。" }).click();
  expect((await spoken(page)).at(-1)).toEqual({ lang: "ja-JP", text: "パンをください。", pitch: 1.3, rate: 0.95 });

  await page.reload();
  await expect(page.getByRole("button", { name: "Lời thoại" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(FIRST_LINE).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Xin mời quý khách.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Từ vựng trong bài" })).toBeVisible();

  await page.getByRole("button", { name: "Lời thoại" }).click();
  await expect(page.getByText(FIRST_LINE).filter({ visible: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Lời thoại" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText(FIRST_LINE).filter({ visible: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Từ vựng trong bài" })).toHaveCount(0);
});

test("câu đang phát được tô nền khi lời thoại hiện", async ({ page }) => {
  await fakeSpeech(page, true);
  await mockListening(page);
  await loginAndWaitHome(page);
  await page.goto("/nghe/nghe-n5-a");
  await page.getByRole("button", { name: "Lời thoại" }).click();
  const cur = page.locator('[data-current="true"]');
  await expect(cur).toHaveCount(0);

  await page.getByRole("button", { name: "Phát hội thoại" }).click();
  await expect(cur).toHaveCount(1);
  await expect(page.locator("#ls-0")).toHaveAttribute("data-current", "true");
  const bg = await page.locator("#ls-0 > div").first().evaluate((el) => getComputedStyle(el).backgroundColor);
  const other = await page.locator("#ls-1 > div").first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe(other);

  await advance(page);
  await expect(page.locator("#ls-1")).toHaveAttribute("data-current", "true");
  await expect(page.locator("#ls-0")).toHaveAttribute("data-current", "false");
  await advance(page);
  await advance(page);
  await expect(cur).toHaveCount(0);
});

test("trả lời: chấm ngay, RPC submit_reading đúng tham số, lời thoại tự mở (không nhớ lại)", async ({ page }) => {
  await mockListening(page).then(async (ctl) => {
    await fakeSpeech(page);
    await loginAndWaitHome(page);
    await page.goto("/nghe/nghe-n5-a");
    await expect(page.getByText(FIRST_LINE).filter({ visible: true })).toHaveCount(0);

    const submit = page.getByRole("button", { name: "Nộp bài" });
    await expect(page.getByRole("button", { name: /^Câu tiếp/ })).toBeDisabled();
    await answerAll(page, ["ベトナム", "ベトナム", "ちゅうごく"]);
    await submit.click();

    await expect(page.getByText("Đúng 2/3 câu")).toBeVisible();
    await expect(page.getByText("Giải thích câu 2.")).toBeVisible();
    await expect(page.getByText(FIRST_LINE).filter({ visible: true })).toBeVisible();
    await expect.poll(() => ctl.bodies.length).toBe(1);
    expect(ctl.bodies[0].p_passage_id).toBe("nghe-n5-a");
    expect(ctl.bodies[0].p_study_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(ctl.bodies[0].p_answers).toEqual([0, 0, 2]);

    // Tự mở chỉ trong lượt này.
    await page.reload();
    await expect(page.getByRole("button", { name: "Lời thoại" })).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText(FIRST_LINE).filter({ visible: true })).toHaveCount(0);
  });
});

test("không có giọng ja-JP: báo rõ, không có trình phát, lời thoại hiện sẵn, vẫn trả lời được", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { getVoices: () => [], speak() {}, cancel() {}, addEventListener() {}, removeEventListener() {} },
    });
  });
  const ctl = await mockListening(page);
  await loginAndWaitHome(page);
  await page.goto("/nghe/nghe-n5-a");
  await expect(page.getByText(/Thiết bị chưa có giọng tiếng Nhật/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Phát hội thoại" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Lời thoại" })).toHaveCount(0);
  await expect(page.getByText(FIRST_LINE).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Phát âm/ })).toHaveCount(0);

  await answerAll(page, ["ベトナム", "にほん", "ちゅうごく"]);
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect.poll(() => ctl.bodies.length).toBe(1);
  expect(ctl.bodies[0].p_answers).toEqual([0, 1, 2]);
});

test("chuyển hướng giữa /doc và /nghe theo loại bài; không tìm thấy bài", async ({ page }) => {
  await mockListening(page);
  await loginAndWaitHome(page);
  await page.goto("/doc/nghe-n5-a");
  await expect(page).toHaveURL(/\/nghe\/nghe-n5-a$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("コンビニ");

  await page.goto("/nghe/n5-a");
  await expect(page).toHaveURL(/\/doc\/n5-a$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("私");

  await page.goto("/nghe/khong-co");
  await expect(page.getByText("Không tìm thấy bài này")).toBeVisible();
});

test("bài trước/sau trong cùng cấp chỉ gồm bài nghe", async ({ page }) => {
  await fakeSpeech(page);
  await mockListening(page);
  await loginAndWaitHome(page);
  await page.goto("/nghe/nghe-n5-a");
  await expect(page.getByRole("link", { name: /Bài sau/ })).toHaveAttribute("href", "/nghe/nghe-n5-b");
  await expect(page.getByRole("link", { name: /Bài trước/ })).toHaveCount(0);
});

for (const [w, h] of [
  [1280, 800],
  [375, 812],
] as const) {
  test(`bài nghe ${w}px: axe sạch (đầu bài, đang phát với lời thoại, sau khi nộp), không tràn ngang`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await fakeSpeech(page, true);
    await mockListening(page);
    await loginAndWaitHome(page);
    await page.goto("/nghe/nghe-n5-a");
    await expect(page.getByRole("button", { name: "Phát hội thoại" })).toBeEnabled();
    await axe(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    await page.getByRole("button", { name: "Lời thoại" }).click();
    await page.getByRole("button", { name: /Bản dịch/ }).click();
    await page.getByRole("button", { name: "Phát hội thoại" }).click();
    await expect(page.getByText(/Đang nói:/)).toBeVisible();
    await axe(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    await page.getByRole("button", { name: "Dừng" }).click();
    await answerAll(page, ["ベトナム", "ベトナム", "ちゅうごく"]);
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText("Đúng 2/3 câu")).toBeVisible();
    await axe(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}

// ---- Mỗi nhân vật một giọng (V1) ----
test.describe("giọng theo nhân vật", () => {
  const TWO = [{ name: "Kyoko giả" }, { name: "Otoya giả" }];

  async function playAll(page: Page) {
    await page.goto("/nghe/nghe-n5-a");
    await page.getByRole("button", { name: "Phát hội thoại" }).click();
    await expect.poll(async () => (await utterances(page)).length).toBe(3);
    return utterances(page);
  }

  test("máy có 2 giọng ja: nhân vật đầu dùng giọng đã chọn, nhân vật sau giọng khác, cao độ vẫn theo người nói", async ({ page }) => {
    await fakeVoices(page, TWO, { prefs: { "nihongo:voice": JSON.stringify({ voiceURI: "Otoya giả", name: "Otoya giả" }) } });
    await mockListening(page);
    await loginAndWaitHome(page);
    const u = await playAll(page);
    expect(u.map((x) => x.voiceURI)).toEqual(["Otoya giả", "Kyoko giả", "Otoya giả"]); // a, b, a
    expect(u.map((x) => x.pitch)).toEqual([1, 1.3, 1]);
  });

  test("tắt công tắc hoặc chỉ có 1 giọng: mọi nhân vật một giọng, phân biệt bằng cao độ", async ({ page }) => {
    await fakeVoices(page, TWO, { prefs: { "nihongo:voice-per-speaker": "0" } });
    await mockListening(page);
    await loginAndWaitHome(page);
    expect(new Set((await playAll(page)).map((x) => x.voiceURI)).size).toBe(1);
  });

  test("một giọng ja duy nhất: một giọng, cao độ khác nhau", async ({ page }) => {
    await fakeVoices(page, [{ name: "Kyoko giả" }]);
    await mockListening(page);
    await loginAndWaitHome(page);
    const u = await playAll(page);
    expect(new Set(u.map((x) => x.voiceURI))).toEqual(new Set(["Kyoko giả"]));
    expect(u.map((x) => x.pitch)).toEqual([1, 1.3, 1]);
  });

  test("nút phát âm từng câu dùng giọng của người nói câu đó", async ({ page }) => {
    await fakeVoices(page, TWO);
    await mockListening(page);
    await loginAndWaitHome(page);
    await page.goto("/nghe/nghe-n5-a");
    await page.getByRole("button", { name: "Lời thoại" }).click();
    await page.getByRole("button", { name: "Phát âm: パンをください。" }).click();
    expect((await utterances(page)).at(-1)).toMatchObject({ pitch: 1.3, voiceURI: "Otoya giả" });
  });
});

// ---- Giọng nhân vật dựng sẵn (VOICEVOX) ----
const CLIP_TEXTS = ["いらっしゃいませ。", "パンをください。", "ひゃくえんです。"];
const CLIP_ITEMS = { "nghe-n5-a": { speakers: ["a", "b"], texts: CLIP_TEXTS } };

test("giọng nhân vật: phát chuỗi file đúng thứ tự theo dàn mặc định (A), tốc độ qua playbackRate, credit, không dùng giọng máy, Dừng", async ({ page }) => {
  await fakeSpeech(page);
  await fakeAudio(page, { hold: true });
  await routeManifest(page, CLIP_ITEMS);
  await mockListening(page);
  await loginAndWaitHome(page);
  await page.goto("/nghe/nghe-n5-a");
  await expect(page.getByTestId("voice-credit")).toHaveText("Giọng: VOICEVOX:春日部つむぎ · VOICEVOX:玄野武宏");
  const credit = await page.getByTestId("voice-credit").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(credit).toBeGreaterThanOrEqual(14);

  await page.getByRole("button", { name: "Phát hội thoại" }).click();
  await expect(page.getByRole("button", { name: "Dừng" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/Đang nói:/)).toContainText("てんいん");
  await expect.poll(async () => (await playedClips(page)).length).toBe(1);
  expect((await playedClips(page))[0]).toEqual({ src: "/audio/vv/a/nghe-n5-a/0.mp3", rate: 0.95, preservesPitch: true });
  await advanceClip(page);
  await expect(page.getByText(/Đang nói:/)).toContainText("ミン");
  await advanceClip(page);
  await advanceClip(page);
  await expect(page.getByRole("button", { name: "Phát hội thoại" })).toBeVisible();
  expect((await playedClips(page)).map((c) => c.src)).toEqual([0, 1, 2].map((i) => `/audio/vv/a/nghe-n5-a/${i}.mp3`));
  expect(await spoken(page)).toEqual([]);

  // Dừng giữa chừng: không phát tiếp.
  await page.getByRole("button", { name: "Phát hội thoại" }).click();
  await expect.poll(async () => (await playedClips(page)).length).toBe(4);
  await page.getByRole("button", { name: "Dừng" }).click();
  await expect(page.getByRole("button", { name: "Phát hội thoại" })).toHaveAttribute("aria-pressed", "false");
  await advanceClip(page);
  expect((await playedClips(page)).length).toBe(4);
  expect(await spoken(page)).toEqual([]);
});

test("giọng nhân vật: đổi dàn ở Cài đặt (B) thì phát file của dàn B; tốc độ Chậm = playbackRate 0.75", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("nihongo:voice-cast", "b"));
  await fakeSpeech(page);
  await fakeAudio(page);
  await routeManifest(page, CLIP_ITEMS);
  await mockListening(page);
  await loginAndWaitHome(page);
  await page.goto("/nghe/nghe-n5-a");
  await expect(page.getByTestId("voice-credit")).toHaveText("Giọng: VOICEVOX:ずんだもん · VOICEVOX:青山龍星");
  await page.getByRole("button", { name: "Chậm" }).click();
  await page.getByRole("button", { name: "Phát hội thoại" }).click();
  await expect(page.getByRole("button", { name: "Phát hội thoại" })).toBeVisible();
  await expect.poll(async () => (await playedClips(page)).length).toBe(3);
  const clips = await playedClips(page);
  expect(clips.map((c) => c.src)).toEqual([0, 1, 2].map((i) => `/audio/vv/b/nghe-n5-a/${i}.mp3`));
  expect(clips.every((c) => c.rate === 0.75 && c.preservesPitch)).toBe(true);
});

test("giọng nhân vật: file lỗi thì câu đó rơi về giọng máy và chuỗi vẫn chạy tới hết", async ({ page }) => {
  await fakeSpeech(page);
  await fakeAudio(page, { fail: ["/1.mp3"] });
  await routeManifest(page, CLIP_ITEMS);
  await mockListening(page);
  await loginAndWaitHome(page);
  await page.goto("/nghe/nghe-n5-a");
  await expect(page.getByTestId("voice-credit")).toBeVisible();
  await page.getByRole("button", { name: "Phát hội thoại" }).click();
  await expect(page.getByRole("button", { name: "Phát hội thoại" })).toBeVisible({ timeout: 8000 });
  expect((await playedClips(page)).map((c) => c.src)).toEqual(["/audio/vv/a/nghe-n5-a/0.mp3", "/audio/vv/a/nghe-n5-a/2.mp3"]);
  expect((await spoken(page)).map((u) => u.text)).toEqual(["パンをください。"]);
});

test("giọng nhân vật: không có manifest, chọn Giọng của máy, hoặc nội dung đã đổi thì dùng giọng máy và không hiện credit", async ({ page }) => {
  // 1) manifest 404.
  await fakeSpeech(page);
  await fakeAudio(page);
  await routeManifest(page, CLIP_ITEMS, 404);
  await mockListening(page);
  await loginAndWaitHome(page);
  await page.goto("/nghe/nghe-n5-a");
  await page.getByRole("button", { name: "Phát hội thoại" }).click();
  await expect.poll(async () => (await spoken(page)).length).toBe(3);
  expect(await playedClips(page)).toEqual([]);
  await expect(page.getByTestId("voice-credit")).toHaveCount(0);
});

test("giọng nhân vật: chọn Giọng của máy, hoặc chữ ký không khớp, thì giọng máy", async ({ page }) => {
  await fakeSpeech(page);
  await fakeAudio(page);
  await routeManifest(page, { "nghe-n5-a": { speakers: ["a", "b"], texts: ["khác.", "パンをください。", "ひゃくえんです。"] } });
  await mockListening(page);
  await loginAndWaitHome(page);
  await page.goto("/nghe/nghe-n5-a");
  await page.getByRole("button", { name: "Phát hội thoại" }).click();
  await expect.poll(async () => (await spoken(page)).length).toBe(3);
  expect(await playedClips(page)).toEqual([]);
  await expect(page.getByTestId("voice-credit")).toHaveCount(0);
});

test("giọng nhân vật: chọn Giọng của máy thì phát bằng giọng máy", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("nihongo:voice-cast", "device"));
  await fakeSpeech(page);
  await fakeAudio(page);
  await routeManifest(page, CLIP_ITEMS);
  await mockListening(page);
  await loginAndWaitHome(page);
  await page.goto("/nghe/nghe-n5-a");
  await page.getByRole("button", { name: "Phát hội thoại" }).click();
  await expect.poll(async () => (await spoken(page)).length).toBe(3);
  expect(await playedClips(page)).toEqual([]);
  await expect(page.getByTestId("voice-credit")).toHaveCount(0);
});

test("giọng nhân vật: máy không có giọng ja nhưng bài có file vẫn phát được, nút phát từng câu dùng file", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { getVoices: () => [], speak() {}, cancel() {}, addEventListener() {}, removeEventListener() {} },
    });
  });
  await fakeAudio(page);
  await routeManifest(page, CLIP_ITEMS);
  await mockListening(page);
  await loginAndWaitHome(page);
  await page.goto("/nghe/nghe-n5-a");
  await expect(page.getByText(/Thiết bị chưa có giọng tiếng Nhật/)).toHaveCount(0);
  const play = page.getByRole("button", { name: "Phát hội thoại" });
  await expect(play).toBeEnabled();
  await play.click();
  await expect.poll(async () => (await playedClips(page)).length).toBe(3);
  await page.getByRole("button", { name: "Lời thoại" }).click();
  await page.getByRole("button", { name: "Phát âm: パンをください。" }).click();
  await expect.poll(async () => (await playedClips(page)).length).toBe(4);
  expect((await playedClips(page))[3].src).toBe("/audio/vv/a/nghe-n5-a/1.mp3");
});
