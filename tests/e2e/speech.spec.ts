import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { loginAndWaitHome, mockLoggedInBackend, beginReview } from "./helpers";

interface Queue {
  due: unknown[];
  new_done_today: number;
  new_candidates: unknown[];
}
const sample = JSON.parse(readFileSync("tests/fixtures/queue-sample.json", "utf8")) as Queue;
// Thẻ đầu tiên của phiên là từ vựng 学生 (がくせい).
const queue: Queue = { ...sample, new_candidates: [] };

interface FakeOptions {
  /** Không gọi onend sau khi speak: lượt phát kéo dài đến khi test tự kết thúc. */
  hold?: boolean;
  /** Danh sách giọng rỗng lúc đầu; test gọi window.__showVoices() để giọng xuất hiện và bắn voiceschanged. */
  lateVoices?: boolean;
}

/** Giả speechSynthesis: `voices` giọng, speak ghi văn bản vào window.__spoken rồi báo kết thúc (trừ khi `hold`). */
async function fakeSpeech(page: Page, voices: { name: string; lang: string }[], autoSpeak = false, opts: FakeOptions = {}) {
  await page.addInitScript(
    ({ voices, autoSpeak, opts }) => {
      const w = window as unknown as { __spoken: string[]; __cancels: number };
      w.__spoken = [];
      w.__cancels = 0;
      const all = voices.map((v) => ({ ...v, localService: true, default: false, voiceURI: v.name }));
      let list = opts.lateVoices ? [] : all;
      const listeners: Record<string, Set<() => void>> = {};
      (w as unknown as { __showVoices: () => void }).__showVoices = () => {
        list = all;
        listeners["voiceschanged"]?.forEach((cb) => cb());
      };
      // Utterance giả: Utterance thật từ chối `voice` không phải SpeechSynthesisVoice thật.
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
            if (!opts.hold) setTimeout(() => u.onend?.(), 50);
          },
          cancel: () => {
            w.__cancels++;
          },
          addEventListener: (type: string, cb: () => void) => {
            (listeners[type] ??= new Set()).add(cb);
          },
          removeEventListener: (type: string, cb: () => void) => {
            listeners[type]?.delete(cb);
          },
        },
      });
      if (autoSpeak) localStorage.setItem("nihongo:auto-speak", "1");
    },
    { voices, autoSpeak, opts },
  );
}

const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken);

async function openReview(page: Page, q: Queue = queue) {
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/rpc/get_today_queue", (route) => route.fulfill({ json: q }));
  await loginAndWaitHome(page);
  await page.getByRole("link", { name: "Bắt đầu ôn" }).click();
  await expect(page).toHaveURL(/\/on-tap$/);
  await beginReview(page);
}

const axe = async (page: Page) => {
  await page.waitForTimeout(700);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};

const JA = [{ name: "Kyoko giả", lang: "ja-JP" }];

test.describe("phát âm tiếng Nhật (FR-C1, FR-C2)", () => {
  test("mặt sau thẻ từ vựng có nút phát đúng cách đọc; không tự phát khi tùy chọn tắt", async ({ page }) => {
    await fakeSpeech(page, JA);
    await openReview(page);
    expect(await spoken(page)).toEqual([]);
    await page.keyboard.press("Space");
    await expect(page.getByText("がくせい").first()).toBeVisible();
    const btn = page.getByRole("button", { name: "Phát âm: がくせい" });
    await expect(btn).toBeVisible();
    // WCAG 3.1.2: phần chữ Nhật trong tên nút mang lang="ja", "Phát âm:" giữ tiếng Việt.
    expect(await btn.evaluate((el) => {
      const ids = (el.getAttribute("aria-labelledby") ?? "").split(" ");
      return ids.map((id) => {
        const n = document.getElementById(id)!;
        return [n.textContent?.trim(), n.getAttribute("lang")];
      });
    })).toEqual([["Phát âm:", null], ["がくせい", "ja"]]);
    // Đo sau khi hiệu ứng lật thẻ kết thúc: giữa chừng khung bị co theo transform.
    await expect.poll(async () => (await btn.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(44);
    await expect.poll(async () => (await btn.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(await spoken(page)).toEqual([]);
    await btn.click();
    expect(await spoken(page)).toEqual(["ja-JP|がくせい"]);
    await expect(btn).toHaveAttribute("data-playing", "false"); // onend đã báo
    await expect(btn).toHaveAttribute("aria-pressed", "false");
    await axe(page);
  });

  test("bật tự phát thì lật thẻ phát ngay", async ({ page }) => {
    await fakeSpeech(page, JA, true);
    await openReview(page);
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Phát âm: がくせい" })).toBeVisible();
    expect(await spoken(page)).toEqual(["ja-JP|がくせい"]);
  });

  test("không có giọng: ẩn nút phát âm, Cài đặt báo chưa có giọng và khóa công tắc", async ({ page }) => {
    await fakeSpeech(page, [{ name: "English", lang: "en-US" }], true);
    await openReview(page);
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: /^Nhớ/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Phát âm/ })).toHaveCount(0);
    expect(await spoken(page)).toEqual([]);

    await page.goto("/cai-dat");
    await expect(page.getByText("Thiết bị chưa có giọng tiếng Nhật.")).toBeVisible({ timeout: 5000 });
    await expect(page.getByText("Mọi bài học vẫn dùng được, không cần âm thanh.")).toBeVisible();
    await expect(page.getByRole("button", { name: /Nghe thử giọng/ })).toHaveCount(0);
    await expect(page.getByTestId("voice-install-help")).toBeVisible();
    await expect(page.getByRole("switch", { name: "Tự phát âm khi lật thẻ" })).toBeDisabled();
    await axe(page);
  });

  test("Cài đặt: có giọng thì nghe thử phát câu mẫu và công tắc lưu trên thiết bị", async ({ page }) => {
    await fakeSpeech(page, JA);
    await mockLoggedInBackend(page);
    await loginAndWaitHome(page);
    await page.goto("/cai-dat");
    await page.getByRole("button", { name: "Tùy chỉnh giọng máy" }).click();
    await expect(page.getByTestId("voice-status")).toContainText("Kyoko giả");
    await page.getByRole("button", { name: "Nghe thử giọng Kyoko giả" }).click();
    expect(await spoken(page)).toEqual(["ja-JP|こんにちは、いっしょに べんきょうしましょう"]);
    const sw = page.getByRole("switch", { name: "Tự phát âm khi lật thẻ" });
    await expect(sw).toBeEnabled();
    await expect(sw).not.toBeChecked();
    await sw.check({ force: true });
    expect(await page.evaluate(() => localStorage.getItem("nihongo:auto-speak"))).toBe("1");
    await axe(page);
  });

  test("đang phát: data-playing bật; bấm nút thứ hai thì nút thứ nhất tắt và lượt cũ bị hủy", async ({ page }) => {
    await fakeSpeech(page, JA, false, { hold: true });
    // Thẻ đầu có câu ví dụ để mặt sau có hai nút phát.
    const [first, ...rest] = queue.due as { details: Record<string, unknown> }[];
    const withExample: Queue = {
      ...queue,
      due: [{ ...first, details: { ...first.details, example_ja: "学生です。", example_vi: "Tôi là sinh viên." } }, ...rest],
    };
    await openReview(page, withExample);
    await page.keyboard.press("Space");
    await expect(page.getByText("がくせい").first()).toBeVisible();
    const reading = page.getByRole("button", { name: "Phát âm: がくせい" });
    const buttons = page.getByRole("button", { name: /^Phát âm/ });
    await expect(buttons).toHaveCount(2); // cách đọc và câu ví dụ
    const other = buttons.nth(1);
    await expect(reading).toHaveAttribute("data-playing", "false");
    const cancels = () => page.evaluate(() => (window as unknown as { __cancels: number }).__cancels);
    const before = await cancels();

    await reading.click();
    await expect(reading).toHaveAttribute("data-playing", "true");
    await other.click();
    await expect(other).toHaveAttribute("data-playing", "true");
    await expect(reading).toHaveAttribute("data-playing", "false");
    expect(await cancels()).toBe(before + 2);

    await expect(other).toHaveAttribute("aria-pressed", "true");
    await expect(reading).toHaveAttribute("aria-pressed", "false");

    // Bấm lại cùng nút khi đang phát: dừng (hủy giọng), không phát lại.
    const beforeStop = await cancels();
    await other.click();
    await expect(other).toHaveAttribute("data-playing", "false");
    await expect(other).toHaveAttribute("aria-pressed", "false");
    expect(await cancels()).toBeGreaterThan(beforeStop);
    expect(await spoken(page)).toHaveLength(2);
  });

  test("giọng xuất hiện muộn (voiceschanged sau khi render): nút hiện ra", async ({ page }) => {
    await fakeSpeech(page, JA, false, { lateVoices: true });
    await openReview(page);
    await page.keyboard.press("Space");
    await expect(page.getByText("がくせい").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Phát âm/ })).toHaveCount(0);
    await page.evaluate(() => (window as unknown as { __showVoices: () => void }).__showVoices());
    await expect(page.getByRole("button", { name: "Phát âm: がくせい" })).toBeVisible();
  });

  test("bảng kana: nút phát đọc đúng chữ đang chọn, nằm ngoài vùng aria-live", async ({ page }) => {
    await fakeSpeech(page, JA);
    await mockLoggedInBackend(page);
    const rows = [
      ["あ", "a", 1],
      ["か", "ka", 2],
    ].map(([kana, romaji, sort_order]) => ({
      id: `kana:hira:${kana}`,
      sort_order,
      kana_details: { script: "hira", kana, romaji, grp: "basic" },
    }));
    await page.route("**/rest/v1/cards**", (route) => route.fulfill({ json: rows }));
    await loginAndWaitHome(page);
    await page.goto("/kana");
    await page.getByRole("button", { name: "か, ka" }).click();
    const speakBtn = page.getByTestId("kana-detail").getByRole("button", { name: "Phát âm: か" });
    await expect(speakBtn).toBeVisible();
    await expect(page.locator('[aria-live="polite"]').getByRole("button")).toHaveCount(0);
    await speakBtn.click();
    expect(await spoken(page)).toEqual(["ja-JP|か"]);
    await page.getByRole("button", { name: "あ, a" }).click();
    await page.getByTestId("kana-detail").getByRole("button", { name: "Phát âm: あ" }).click();
    expect(await spoken(page)).toEqual(["ja-JP|か", "ja-JP|あ"]);
  });

  test("tự phát bật: giữ phím Space (nhấn lặp) chỉ phát một lần", async ({ page }) => {
    await fakeSpeech(page, JA, true);
    await openReview(page);
    await page.keyboard.down("Space");
    for (let i = 0; i < 4; i++) await page.keyboard.down("Space"); // keydown lặp khi giữ phím
    await page.keyboard.up("Space");
    await expect(page.getByRole("button", { name: "Phát âm: がくせい" })).toBeVisible();
    await page.waitForTimeout(300);
    expect(await spoken(page)).toEqual(["ja-JP|がくせい"]);
  });
});

const EN = [{ name: "English", lang: "en-US" }];
const hint = (page: Page) => page.getByTestId("no-voice-hint");

const kanaRows = [
  ["あ", "a", 1],
  ["か", "ka", 2],
].map(([kana, romaji, sort_order]) => ({
  id: `kana:hira:${kana}`,
  sort_order,
  kana_details: { script: "hira", kana, romaji, grp: "basic" },
}));
const grammarRow = {
  point_id: "wa-desu",
  card_id: "grammar:wa-desu",
  cards: { published: true },
  level: "N5",
  sort: 1,
  title: "AはBです",
  pattern: "A は B です",
  meaning_vi: "A là B",
  explanation: [{ heading: "Cách dùng", body: "Dùng để nói A là B." }],
  notes: [],
  examples: [{ ja: "私は学生です。", ruby: "私[わたし]は学生[がくせい]です。", vi: "Tôi là sinh viên." }],
  exercises: [{ type: "cloze", prompt_ja: "私＿＿学生です。", answer: "は", choices: ["は", "が", "を", "に"], vi: "Tôi là sinh viên." }],
};
const passageRow = {
  id: "n5-a",
  level: "N5",
  sort: 1,
  title: "Bài A",
  title_ja: "私の名前",
  title_ruby: "私[わたし]の 名前[なまえ]",
  topic: "bản thân",
  paragraphs: [[{ ja: "私は学生です。", ruby: "私[わたし]は学生[がくせい]です。", vi: "Tôi là sinh viên." }]],
  glossary: [],
  questions: [
    {
      prompt_ja: "しつもん",
      prompt_ruby: "しつもん",
      prompt_vi: "Câu hỏi?",
      choices: ["a", "b", "c", "d"],
      choices_vi: ["a", "b", "c", "d"],
      answer: 0,
      explain_vi: "Giải thích.",
    },
  ],
};
const one = (row: object) => (r: import("@playwright/test").Route) =>
  r.fulfill({ contentType: "application/vnd.pgrst.object+json", json: row });

/** Mở từng màn trong 4 màn có nút loa; trả về chỗ chờ nút/loa xuất hiện khi có giọng. */
const SCREENS: { name: string; open: (page: Page) => Promise<void>; speakBtn: (page: Page) => Locator }[] = [
  {
    name: "/on-tap",
    open: async (page) => {
      await openReview(page);
      await page.keyboard.press("Space");
      await expect(page.getByText("がくせい").first()).toBeVisible();
    },
    speakBtn: (page) => page.getByRole("button", { name: "Phát âm: がくせい" }),
  },
  {
    name: "/kana",
    open: async (page) => {
      await mockLoggedInBackend(page);
      await page.route("**/rest/v1/cards**", (r) => r.fulfill({ json: kanaRows }));
      await loginAndWaitHome(page);
      await page.goto("/kana");
      await page.getByRole("button", { name: "か, ka" }).click();
    },
    speakBtn: (page) => page.getByTestId("kana-detail").getByRole("button", { name: "Phát âm: か" }),
  },
  {
    name: "/ngu-phap/[id]",
    open: async (page) => {
      await mockLoggedInBackend(page);
      await page.route("**/rest/v1/grammar_details**", one(grammarRow));
      await page.route("**/rest/v1/card_states**", (r) => r.fulfill({ json: [] }));
      await loginAndWaitHome(page);
      await page.goto("/ngu-phap/wa-desu");
      await expect(page.getByRole("heading", { name: "Ví dụ" })).toBeVisible();
    },
    speakBtn: (page) => page.getByRole("button", { name: /^Phát âm/ }),
  },
  {
    name: "/doc/[id]",
    open: async (page) => {
      await mockLoggedInBackend(page);
      await page.route("**/rest/v1/reading_passages**", one(passageRow));
      await page.route("**/rest/v1/reading_attempts**", (r) => r.fulfill({ json: [] }));
      await loginAndWaitHome(page);
      await page.goto("/doc/n5-a");
      await expect(page.getByRole("button", { name: "Furigana" })).toBeVisible();
    },
    speakBtn: (page) => page.getByRole("button", { name: /^Phát âm/ }).first(),
  },
];

test.describe("gợi ý khi không có giọng tiếng Nhật", () => {
  for (const sc of SCREENS) {
    test(`${sc.name}: không có giọng thì hiện đúng một dòng gợi ý, không có nút phát âm`, async ({ page }) => {
      await fakeSpeech(page, EN);
      await sc.open(page);
      await expect(hint(page)).toHaveCount(1, { timeout: 5000 });
      if (sc.name === "/on-tap") {
        await expect(page.locator("header").getByTestId("no-voice-hint")).toHaveCount(1);
        await expect(hint(page)).toHaveAttribute("href", "/cai-dat#am-thanh");
      } else {
        await expect(hint(page)).toContainText("Thiết bị chưa có giọng tiếng Nhật nên chưa phát âm được.");
      }
      if (sc.name !== "/on-tap") {
        await expect(hint(page).getByRole("link", { name: "Cách cài giọng" })).toHaveAttribute("href", "/cai-dat#am-thanh");
      }
      await expect(page.getByRole("button", { name: /^Phát âm/ })).toHaveCount(0);
    });

    test(`${sc.name}: có giọng thì không có gợi ý`, async ({ page }) => {
      await fakeSpeech(page, JA);
      await sc.open(page);
      await expect(sc.speakBtn(page)).toBeVisible();
      await expect(hint(page)).toHaveCount(0);
    });
  }

  test("/on-tap 375px: gợi ý hiện muộn không làm thẻ nhích", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await fakeSpeech(page, EN);
    await openReview(page);
    const flip = page.getByRole("button", { name: /Lật thẻ/ });
    await expect(flip).toBeVisible();
    await page.waitForTimeout(500); // chờ hiệu ứng vào của thẻ xong rồi mới đo
    const before = await flip.boundingBox();
    await expect(hint(page)).toHaveCount(0);
    await expect(hint(page)).toHaveCount(1, { timeout: 5000 });
    const after = await flip.boundingBox();
    expect(Math.abs(after!.y - before!.y)).toBeLessThanOrEqual(1);
    // Mô phỏng bộ đếm 2 chữ số ("12 / 20") rồi đo thanh tiến độ.
    await page.evaluate(() => {
      const c = document.querySelector("header [aria-live]");
      if (c) c.innerHTML = `<span class="sr-only">Thẻ </span>12 / 20`;
    });
    const bar = await page.getByRole("progressbar").boundingBox();
    expect(bar!.width).toBeGreaterThanOrEqual(130);
    // Ở 375px chỉ còn biểu tượng: chữ ẩn, tên truy cập đầy đủ, vùng bấm >= 44x44.
    await expect(hint(page).getByText("Chưa có giọng")).toBeHidden();
    await expect(hint(page)).toHaveAttribute("aria-label", /chưa có giọng tiếng Nhật/i);
    const hb = await hint(page).boundingBox();
    expect(hb!.width).toBeGreaterThanOrEqual(44);
    expect(hb!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(hint(page).getByText("Chưa có giọng")).toBeVisible();
  });

  test("bấm Cách cài giọng về Cài đặt, mục Âm thanh nằm trong khung nhìn", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await fakeSpeech(page, EN);
    await SCREENS[1].open(page);
    await hint(page).getByRole("link", { name: "Cách cài giọng" }).click();
    await expect(page).toHaveURL(/\/cai-dat#am-thanh$/);
    await expect(page.getByRole("heading", { name: "Âm thanh" })).toBeInViewport({ timeout: 5000 });
  });
});
