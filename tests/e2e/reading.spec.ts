import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

const sentence = (ja: string, ruby: string, vi: string) => ({ ja, ruby, vi });
const question = (n: number, answer: number) => ({
  prompt_ja: `しつもん${n}`,
  prompt_ruby: `しつもん${n}`,
  prompt_vi: `Câu hỏi ${n}?`,
  choices: ["ベトナム", "にほん", "ちゅうごく", "かんこく"],
  choices_vi: ["Việt Nam", "Nhật Bản", "Trung Quốc", "Hàn Quốc"],
  answer,
  explain_vi: `Giải thích câu ${n}.`,
});
const passage = (id: string, level: string, sort: number, title: string) => ({
  id,
  level,
  sort,
  title,
  title_ja: "私の名前",
  title_ruby: "私[わたし]の 名前[なまえ]",
  topic: "bản thân",
  paragraphs: [
    [
      sentence("私は学生です。", "私[わたし]は学生[がくせい]です。", "Tôi là sinh viên."),
      sentence("ベトナムから来ました。", "ベトナムから来[き]ました。", "Tôi đến từ Việt Nam."),
    ],
    [sentence("どうぞよろしく。", "どうぞよろしく。", "Rất mong được giúp đỡ.")],
  ],
  glossary: [
    { word: "学生", reading: "がくせい", vi: "sinh viên" },
    { word: "来る", reading: "くる", vi: "đến" },
    { word: "名前", reading: "なまえ", vi: "tên" },
  ],
  questions: [question(1, 0), question(2, 1), question(3, 2)],
});
// Không theo thứ tự sort để kiểm tra truy vấn sắp xếp.
const PASSAGES = [passage("n5-b", "N5", 2, "Bài B"), passage("n5-a", "N5", 1, "Bài A"), passage("n4-a", "N4", 1, "Bài N4")];

interface Ctl {
  bodies: { p_passage_id: string; p_study_date: string; p_answers: number[] }[];
  /** Số lần gọi RPC tiếp theo sẽ lỗi. */
  fail: number;
}

async function mockReading(
  page: Page,
  opts: { passages?: typeof PASSAGES; profileLevel?: string; attempts?: object[]; failList?: boolean } = {},
) {
  const ctl: Ctl = { bodies: [], fail: 0 };
  const backend = await mockLoggedInBackend(page);
  if (opts.profileLevel) backend.row.level = opts.profileLevel;
  await page.route("**/rest/v1/reading_passages**", (r) => {
    if (opts.failList) return r.fulfill({ status: 500, json: { message: "boom" } });
    const url = new URL(r.request().url());
    const select = url.searchParams.get("select") ?? "";
    const id = url.searchParams.get("id");
    const lv = url.searchParams.get("level");
    let rows: object[] = (opts.passages ?? PASSAGES).slice();
    if (id) rows = (rows as typeof PASSAGES).filter((x) => `eq.${x.id}` === id);
    if (lv) rows = (rows as typeof PASSAGES).filter((x) => `eq.${x.level}` === lv);
    rows.sort((a, b) => (a as typeof PASSAGES[number]).sort - (b as typeof PASSAGES[number]).sort);
    const single = (r.request().headers()["accept"] ?? "").includes("vnd.pgrst.object");
    if (single) {
      return rows[0]
        ? r.fulfill({ contentType: "application/vnd.pgrst.object+json", json: rows[0] })
        : r.fulfill({ status: 406, contentType: "application/json", json: { code: "PGRST116", message: "0 rows" } });
    }
    // Danh sách không lấy đoạn văn, từ vựng và câu hỏi.
    if (!select.includes("paragraphs")) {
      rows = rows.map((x) => {
        const { paragraphs: _p, questions: _q, glossary: _g, ...rest } = x as typeof PASSAGES[number];
        void _p;
        void _q;
        void _g;
        return rest;
      });
    }
    return r.fulfill({ json: rows });
  });
  await page.route("**/rest/v1/reading_attempts**", (r) =>
    r.fulfill({
      json: opts.attempts ?? [
        { passage_id: "n5-a", study_date: "2026-11-20", correct: 2, total: 3 },
        { passage_id: "n5-a", study_date: "2026-11-25", correct: 1, total: 3 },
      ],
    }),
  );
  await page.route("**/rest/v1/rpc/submit_reading", (r) => {
    const body = JSON.parse(r.request().postData() ?? "{}") as Ctl["bodies"][number];
    ctl.bodies.push(body);
    if (ctl.fail > 0) {
      ctl.fail--;
      return r.fulfill({ status: 500, json: { message: "boom" } });
    }
    return r.fulfill({ json: { status: "accepted", correct: 3, total: 3 } });
  });
  return ctl;
}

async function fakeSpeech(page: Page, hold = false) {
  await page.addInitScript((hold) => {
    const w = window as unknown as { __spoken: string[]; __cancels: number };
    w.__spoken = [];
    w.__cancels = 0;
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
        getVoices: () => [{ name: "Fake", lang: "ja-JP", localService: true, default: false, voiceURI: "Fake" }],
        speak: (u: { text: string; lang: string; onend?: () => void }) => {
          w.__spoken.push(`${u.lang}|${u.text}`);
          if (!hold) setTimeout(() => u.onend?.(), 50);
        },
        cancel: () => {
          w.__cancels++;
        },
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    });
  }, hold);
}

/** Cho phép tua đồng hồ trang (Date) mà không đụng bộ hẹn giờ. */
async function shiftableDate(page: Page) {
  await page.addInitScript(() => {
    const R = Date;
    const w = window as unknown as { __off: number };
    w.__off = 0;
    class D extends R {
      constructor(...a: unknown[]) {
        if (a.length === 0) super(R.now() + w.__off);
        else super(...(a as [number]));
      }
      static now() {
        return R.now() + w.__off;
      }
    }
    (window as unknown as { Date: unknown }).Date = D;
  });
}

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

for (const [w, h] of [
  [1280, 800],
  [375, 812],
] as const) {
  test(`danh sách đọc ${w}px: theo sort, nhãn Đã làm là điểm tốt nhất, tab N4, axe sạch`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await mockReading(page);
    await loginAndWaitHome(page);
    await page.goto("/doc");
    await expect(page.getByRole("heading", { name: "Đọc hiểu", level: 1 })).toBeVisible();

    const items = page.getByRole("tabpanel").getByRole("listitem");
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toContainText("Bài A");
    await expect(items.nth(1)).toContainText("Bài B");
    await expect(items.nth(0)).toContainText("bản thân");
    // Điểm tốt nhất qua mọi ngày (2 và 1 -> 2).
    await expect(items.nth(0)).toContainText("Đã làm 2/3");
    await expect(items.nth(1)).not.toContainText("Đã làm");
    expect((await items.nth(0).getByRole("link").boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await axe(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    await page.getByRole("tab", { name: "N4" }).click();
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText("Bài N4");
  });
}

test("tab mặc định theo cấp hồ sơ N4", async ({ page }) => {
  await mockReading(page, { profileLevel: "N4" });
  await loginAndWaitHome(page);
  await page.goto("/doc");
  await expect(page.getByRole("tab", { name: "N4" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel").getByRole("listitem")).toHaveCount(1);
});

test("thanh bên có mục Đọc; lỗi tải có nút thử lại", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockReading(page, { failList: true });
  await loginAndWaitHome(page);
  await page.goto("/doc");
  await expect(page.getByRole("link", { name: "Đọc", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Chưa tải được danh sách bài đọc.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Thử lại" })).toBeVisible();
});

test("trang chính có ô kỹ năng Đọc", async ({ page }) => {
  await mockReading(page);
  await page.route("**/rest/v1/rpc/get_dashboard", (r) =>
    r.fulfill({
      json: { due_count: 5, new_done_today: 0, new_per_day: 10, review_limit: 100, streak: 0, total_days: 0, xp_total: 0, xp_today: 0, median_seconds_7d: null, exam_date: null, studied_today: false },
    }),
  );
  await loginAndWaitHome(page);
  await page.getByRole("main").getByRole("link", { name: /^Đọc/ }).click();
  await expect(page).toHaveURL(/\/doc$/);
});

test("trình đọc: furigana và bản dịch nhớ sau reload, chạm câu hiện dịch", async ({ page }) => {
  await mockReading(page);
  await loginAndWaitHome(page);
  await page.goto("/doc/n5-a");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("私");
  await expect(page.locator("ruby rt").first()).toBeVisible();
  await expect(page.getByText("Tôi là sinh viên.")).toHaveCount(0);

  // Chạm một câu: hiện dịch riêng câu đó.
  await page.getByRole("button", { name: /Dịch câu: 私/ }).first().click();
  await expect(page.getByText("Tôi là sinh viên.")).toBeVisible();
  await expect(page.getByText("Tôi đến từ Việt Nam.")).toHaveCount(0);
  await page.getByRole("button", { name: /Dịch câu: 私/ }).first().click();
  await expect(page.getByText("Tôi là sinh viên.")).toHaveCount(0);

  await page.getByRole("button", { name: /Bản dịch/ }).click();
  await expect(page.getByText("Tôi là sinh viên.")).toBeVisible();
  await expect(page.getByText("Rất mong được giúp đỡ.")).toBeVisible();
  await page.getByRole("button", { name: /Furigana/ }).click();
  await expect(page.locator("ruby")).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("button", { name: "Bản dịch" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Furigana" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("Tôi là sinh viên.")).toBeVisible();
  await expect(page.locator("ruby")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Từ vựng trong bài" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Bài sau/ })).toHaveAttribute("href", "/doc/n5-b");
});

test("trình đọc: đang chọn chữ bản dịch thì chạm không ẩn bản dịch", async ({ page }) => {
  await mockReading(page);
  await loginAndWaitHome(page);
  await page.goto("/doc/n5-a");
  await page.getByRole("button", { name: /Dịch câu: 私/ }).first().click();
  const vi = page.getByTestId("sentence-vi").first();
  await expect(vi).toBeVisible();
  await vi.evaluate((el) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    const sel = window.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(r);
  });
  await vi.click();
  await expect(vi).toBeVisible();
  // Bỏ chọn rồi chạm thì ẩn như thường.
  await page.evaluate(() => window.getSelection()?.removeAllRanges());
  await vi.click();
  await expect(page.getByTestId("sentence-vi")).toHaveCount(0);
});

test("trình đọc: câu đọc, furigana dùng Noto Sans JP (không rơi về font hệ thống)", async ({ page }) => {
  await mockReading(page);
  await loginAndWaitHome(page);
  await page.goto("/doc/n5-a");
  const rt = page.locator("ruby rt").first();
  await expect(rt).toBeVisible();
  for (const el of [rt, page.locator("ruby").first()]) await expect(el).toHaveCSS("font-family", /^["']?Noto Sans JP/);
  // Font thật đã tải, không chỉ khai báo.
  await expect
    .poll(() => page.evaluate(() => [...document.fonts].some((f) => /Noto Sans JP/.test(f.family) && f.status === "loaded")), { timeout: 15_000 })
    .toBe(true);
});

test("trình đọc: không tìm thấy bài", async ({ page }) => {
  await mockReading(page);
  await loginAndWaitHome(page);
  await page.goto("/doc/khong-co");
  await expect(page.getByText("Không tìm thấy bài này")).toBeVisible();
});

test("phát âm từng câu và cả bài bằng cách đọc (không ruby)", async ({ page }) => {
  await fakeSpeech(page);
  await mockReading(page);
  await loginAndWaitHome(page);
  await page.goto("/doc/n5-a");
  await page.getByRole("button", { name: "Phát âm: 私は学生です。" }).click();
  await page.getByRole("button", { name: "Nghe cả bài" }).click();
  const spoken = await page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken);
  expect(spoken[0]).toBe("ja-JP|わたしはがくせいです。");
  expect(spoken[1]).toBe("ja-JP|わたしはがくせいです。ベトナムからきました。\nどうぞよろしく。");
});

test("Nghe cả bài: đổi thành Dừng, bấm Dừng thì cancel; rời trang cũng cancel", async ({ page }) => {
  await fakeSpeech(page, true);
  await mockReading(page);
  await loginAndWaitHome(page);
  await page.goto("/doc/n5-a");
  const cancels = () => page.evaluate(() => (window as unknown as { __cancels: number }).__cancels);

  await page.getByRole("button", { name: "Nghe cả bài" }).click();
  const stop = page.getByRole("button", { name: "Dừng" });
  await expect(stop).toHaveAttribute("aria-pressed", "true");
  expect((await stop.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const before = await cancels();
  await stop.click();
  expect(await cancels()).toBeGreaterThan(before);
  await expect(page.getByRole("button", { name: "Nghe cả bài" })).toHaveAttribute("aria-pressed", "false");

  // Bấm loa một câu khi đang đọc cả bài: cả bài dừng, câu được phát.
  await page.getByRole("button", { name: "Nghe cả bài" }).click();
  await expect(page.getByRole("button", { name: "Dừng" })).toBeVisible();
  await page.getByRole("button", { name: "Phát âm: 私は学生です。" }).click();
  await expect(page.getByRole("button", { name: "Nghe cả bài" })).toBeVisible();

  // Rời trang khi đang đọc cả bài.
  await page.getByRole("button", { name: "Nghe cả bài" }).click();
  await expect(page.getByRole("button", { name: "Dừng" })).toBeVisible();
  const mid = await cancels();
  await page.getByRole("link", { name: /Bài sau/ }).click();
  await expect(page).toHaveURL(/\/doc\/n5-b$/);
  expect(await cancels()).toBeGreaterThan(mid);
});

test("không có giọng ja-JP thì ẩn nút phát âm", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { getVoices: () => [], speak() {}, cancel() {}, addEventListener() {}, removeEventListener() {} },
    });
  });
  await mockReading(page);
  await loginAndWaitHome(page);
  await page.goto("/doc/n5-a");
  await expect(page.getByRole("heading", { name: "Câu hỏi" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Nghe cả bài" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Phát âm/ })).toHaveCount(0);
});

test("trả lời 3 câu: chấm ngay, giải thích, RPC đúng tham số, làm lại", async ({ page }) => {
  const ctl = await mockReading(page);
  await loginAndWaitHome(page);
  await page.goto("/doc/n5-a");
  // Hiện từng câu: chưa chọn thì chưa qua được câu tiếp.
  await expect(page.getByRole("button", { name: /^Câu tiếp/ })).toBeDisabled();
  await expect(page.getByRole("group", { name: "Đáp án câu 2" })).toHaveCount(0);
  const submit = page.getByRole("button", { name: "Nộp bài" });

  // Câu 1 đúng (ベトナム), câu 2 sai (đáp án là にほん), câu 3 đúng (ちゅうごく).
  await answerAll(page, ["ベトナム", "ベトナム", "ちゅうごく"]);
  await expect(submit).toBeEnabled();
  await submit.click();

  await expect(page.getByText("Đúng 2/3 câu")).toBeVisible();
  await expect(page.getByText("Giải thích câu 1.")).toBeVisible();
  await expect(page.getByText("Giải thích câu 2.")).toBeVisible();
  await expect.poll(() => ctl.bodies.length).toBe(1);
  expect(ctl.bodies[0].p_passage_id).toBe("n5-a");
  expect(ctl.bodies[0].p_study_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(ctl.bodies[0].p_answers).toEqual([0, 0, 2]);

  await page.getByRole("button", { name: "Làm lại" }).click();
  await expect(page.getByRole("button", { name: /^Câu tiếp/ })).toBeDisabled();
  await expect(page.getByText("Giải thích câu 1.")).toHaveCount(0);
});

test("RPC lỗi: vẫn hiện kết quả, báo chưa lưu; thử lại gửi đúng p_study_date cũ", async ({ page }) => {
  await shiftableDate(page);
  const ctl = await mockReading(page);
  ctl.fail = 1;
  await loginAndWaitHome(page);
  await page.goto("/doc/n5-a");
  await answerAll(page, ["ベトナム", "にほん", "ちゅうごく"]);
  await page.getByRole("button", { name: "Nộp bài" }).click();

  await expect(page.getByText("Đúng 3/3 câu")).toBeVisible();
  await expect(page.getByText("Chưa lưu được kết quả, cần mạng.")).toBeVisible();
  expect(ctl.bodies).toHaveLength(1);

  // Qua vài ngày rồi mới thử lại: ngày học vẫn là ngày lúc nộp.
  await page.evaluate(() => ((window as unknown as { __off: number }).__off = 3 * 86_400_000));
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByText("Chưa lưu được kết quả, cần mạng.")).toHaveCount(0);
  await expect.poll(() => ctl.bodies.length).toBe(2);
  expect(ctl.bodies[1].p_study_date).toBe(ctl.bodies[0].p_study_date);
  expect(ctl.bodies[1].p_answers).toEqual(ctl.bodies[0].p_answers);
});

for (const [w, h] of [
  [1280, 800],
  [375, 812],
] as const) {
  test(`bài đọc ${w}px: axe sạch ở đầu bài và sau khi nộp, không tràn ngang`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await fakeSpeech(page);
    await mockReading(page);
    await loginAndWaitHome(page);
    await page.goto("/doc/n5-a");
    await page.getByRole("button", { name: /Bản dịch/ }).click();
    await expect(page.getByText("Tôi là sinh viên.")).toBeVisible();
    await axe(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    await answerAll(page, ["ベトナム", "ベトナム", "ちゅうごく"]);
    await page.getByRole("button", { name: "Nộp bài" }).click();
    await expect(page.getByText("Đúng 2/3 câu")).toBeVisible();
    await axe(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}

test("trình đọc 1440px: nút Dịch sát cuối chữ câu (không đẩy ra mép phải)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockReading(page);
  await loginAndWaitHome(page);
  await page.goto("/doc/n5-a");
  await expect(page.locator("ruby rt").first()).toBeVisible();
  const gap = await page.evaluate(() => {
    const row = document.querySelector('[data-testid="sentence"]')!;
    const text = row.firstElementChild!.getBoundingClientRect();
    // Mép phải của chữ thật (không phải của hộp), để câu ngắn cũng đo đúng.
    const range = document.createRange();
    range.selectNodeContents(row.firstElementChild!);
    const textRight = Math.max(text.left, range.getBoundingClientRect().right);
    const btn = row.parentElement!.querySelector("button")!.getBoundingClientRect();
    return btn.left - textRight;
  });
  expect(gap).toBeLessThanOrEqual(48);
});
