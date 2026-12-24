import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { studyDate } from "../../src/lib/domain/study-day";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

function dayOffset(n: number) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return studyDate(new Date(Date.now() + n * 86_400_000), tz);
}

// Ngày thi tính theo ngày lịch địa phương (không theo mốc 04:00 của ngày học).
function calendarOffset(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// 12 ngày học trong 35 ngày gần nhất, tính cả hôm nay (tăng dần như RPC).
const studied = [0, 1, 2, 3, 4, 5, 8, 9, 13, 20, 27, 34].map((n) => dayOffset(-n)).reverse();

const base = {
  due_count: 24,
  new_done_today: 6,
  new_per_day: 10,
  review_limit: 100,
  streak: 6,
  total_days: 19,
  xp_total: 1234,
  xp_today: 33,
  median_seconds_7d: null,
  exam_date: null as string | null,
  studied_today: true,
  level: "N4",
  // Ngày ngoài cửa sổ (nếu lỡ có) không được vẽ.
  study_days_35: [dayOffset(-40), ...studied],
};

async function open(page: Page, dash: object | "fail") {
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/rpc/get_dashboard", (route) =>
    dash === "fail" ? route.abort("failed") : route.fulfill({ json: dash }),
  );
  await loginAndWaitHome(page);
}
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const days = (page: Page) => page.getByRole("region", { name: "Ngày học" });
const grid = (page: Page) => days(page).getByRole("img");
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

test.describe("trang chính", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("hero: thẻ cần ôn, thẻ mới, tiến độ, Bắt đầu ôn", async ({ page }) => {
    await open(page, base);
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Hôm nay: 28 thẻ, khoảng 10 phút");
    const hero = page.getByRole("region", { name: "Ôn hôm nay" });
    await expect(hero).toContainText("24");
    await expect(hero).toContainText("thẻ cần ôn");
    await expect(hero).toContainText("+ 4 thẻ mới");
    const bar = hero.getByRole("progressbar", { name: "Thẻ mới hôm nay" });
    await expect(bar).toHaveAttribute("aria-valuenow", "6");
    await expect(bar).toHaveAttribute("aria-valuemax", "10");
    await expect(hero.getByText("6 / 10 thẻ mới")).toBeVisible();
    await expect(page.getByRole("link", { name: "Bắt đầu ôn" })).toHaveAttribute("href", "/on-tap");
  });

  test("dải ngày học: 35 ô, đúng số dấu triện, nhãn tổng, từng ô ẩn với trình đọc", async ({ page }) => {
    await open(page, base);
    await expect(days(page)).toContainText("19");
    await expect(days(page)).toContainText("ngày đã học");
    await expect(days(page)).toContainText("Chuỗi 6 ngày");
    await expect(grid(page)).toHaveAccessibleName("Đã học 12 trong 35 ngày gần nhất, hôm nay đã học");
    await expect(grid(page).locator(":scope > span")).toHaveCount(35);
    await expect(grid(page).locator(":scope > span[aria-hidden='true']")).toHaveCount(35);
    await expect(grid(page).locator(".dash-seal")).toHaveCount(12);
    await expect(grid(page).locator(".dash-cell-today")).toHaveCount(0);
  });

  test("hôm nay chưa học: ô cuối viền đứt, nhãn nói chưa học", async ({ page }) => {
    await open(page, { ...base, studied_today: false, study_days_35: studied.slice(0, -1) });
    await expect(grid(page)).toHaveAccessibleName("Đã học 11 trong 35 ngày gần nhất, hôm nay chưa học");
    await expect(grid(page).locator(":scope > span").last()).toHaveClass(/dash-cell-today/);
    await expect(grid(page).locator(".dash-seal")).toHaveCount(11);
  });

  test("RPC cũ không có study_days_35: ẩn lưới, trang vẫn đủ", async ({ page }) => {
    const old: Record<string, unknown> = { ...base };
    delete old.study_days_35;
    delete old.level;
    await open(page, old);
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Hôm nay: 28 thẻ, khoảng 10 phút");
    await expect(days(page)).toContainText("19");
    await expect(grid(page)).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Điểm XP" })).toContainText("1.234");
    await expect(page.getByRole("link", { name: "Đặt ngày thi để đếm ngược" })).toBeVisible();
  });

  test("dùng trung vị khi có; giới hạn ôn mỗi ngày chặn thẻ đến hạn", async ({ page }) => {
    await open(page, { ...base, due_count: 250, review_limit: 100, median_seconds_7d: 30, new_done_today: 10 });
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Hôm nay: 100 thẻ, khoảng 50 phút");
    await expect(page.getByRole("region", { name: "Ôn hôm nay" })).toContainText("+ 0 thẻ mới");
  });

  test("chuỗi 0 dùng câu trung tính", async ({ page }) => {
    await open(page, { ...base, streak: 0, total_days: 0, studied_today: false, study_days_35: [] });
    await expect(page.getByText("Bắt đầu chuỗi mới hôm nay")).toBeVisible();
    await expect(grid(page)).toHaveAccessibleName("Đã học 0 trong 35 ngày gần nhất, hôm nay chưa học");
  });

  test("Điểm XP và lối vào trắc nghiệm", async ({ page }) => {
    await open(page, base);
    const xp = page.getByRole("region", { name: "Điểm XP" });
    await expect(xp).toContainText("1.234");
    await expect(xp).toContainText("hôm nay +33");
    await expect(page.getByRole("link", { name: "Trắc nghiệm · 10 câu" })).toHaveAttribute("href", "/trac-nghiem");
    await expect(page.getByRole("main").getByRole("link", { name: /^Nghe/ })).toHaveAttribute("href", "/nghe");
  });

  test("chưa đặt ngày thi: ô gợi ý dẫn tới Cài đặt", async ({ page }) => {
    await open(page, base);
    await expect(page.getByRole("link", { name: "Đặt ngày thi để đếm ngược" })).toHaveAttribute("href", "/cai-dat");
    await expect(page.getByRole("region", { name: /Thi JLPT/ })).toHaveCount(0);
  });

  test("ngày thi: Thi JLPT N4 còn 30 ngày", async ({ page }) => {
    await open(page, { ...base, exam_date: calendarOffset(30) });
    const exam = page.getByRole("region", { name: "Thi JLPT N4 còn" });
    await expect(exam).toContainText("30");
    await expect(exam).toContainText("ngày");
  });

  test("ngày thi: hôm nay thi", async ({ page }) => {
    await open(page, { ...base, exam_date: calendarOffset(0) });
    await expect(page.getByRole("region", { name: "Thi JLPT N4" })).toContainText("Hôm nay thi");
  });

  test("ngày thi: quá hạn mời đặt lại, liên kết tới cài đặt", async ({ page }) => {
    await open(page, { ...base, exam_date: calendarOffset(-10) });
    const link = page.getByRole("region", { name: "Thi JLPT N4" }).getByRole("link");
    await expect(link).toHaveAttribute("href", "/cai-dat");
  });

  test("hết thẻ: Hôm nay đã xong, dấu triện lớn, không còn Bắt đầu ôn", async ({ page }) => {
    await open(page, { ...base, due_count: 0, new_done_today: 10 });
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Hôm nay đã xong");
    const hero = page.getByRole("region", { name: "Ôn hôm nay" });
    await expect(hero).toContainText("Xong rồi. Hẹn mai.");
    await expect(hero.locator(".dash-seal-big")).toBeVisible();
    await expect(page.getByRole("link", { name: "Bắt đầu ôn" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Ôn thêm kana" })).toHaveAttribute("href", "/kana");
    await expect(page.getByRole("link", { name: "Trắc nghiệm · 10 câu" })).toBeVisible();
  });

  test("dấu triện hôm nay đóng một lần mỗi ngày", async ({ page }) => {
    await open(page, base);
    await expect(grid(page).locator("[data-fresh]")).toHaveCount(1);
    await page.reload();
    await expect(grid(page)).toBeVisible();
    await expect(grid(page).locator("[data-fresh]")).toHaveCount(0);
  });

  test("RPC lỗi: thông báo trung tính, Thử lại, Bắt đầu ôn vẫn bấm được", async ({ page }) => {
    await open(page, "fail");
    await expect(page.getByRole("alert").filter({ hasText: "Chưa tải được số liệu" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Bắt đầu ôn" })).toBeEnabled();
    // Thử lại thành công sau khi mạng lại có.
    await page.unroute("**/rest/v1/rpc/get_dashboard");
    await page.route("**/rest/v1/rpc/get_dashboard", (route) => route.fulfill({ json: base }));
    await page.getByRole("button", { name: "Thử lại" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Hôm nay: 28 thẻ, khoảng 10 phút");
  });

  test("tải lại khi tab hiện lại (US-10)", async ({ page }) => {
    await open(page, base);
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Hôm nay: 28 thẻ, khoảng 10 phút");
    await page.unroute("**/rest/v1/rpc/get_dashboard");
    await page.route("**/rest/v1/rpc/get_dashboard", (route) =>
      route.fulfill({ json: { ...base, due_count: 20, new_done_today: 10 } }),
    );
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Hôm nay: 20 thẻ, khoảng 7 phút");
  });

  test.describe("qua ranh giới ngày học", () => {
    test.use({ timezoneId: "Asia/Ho_Chi_Minh" });

    test("tab mở xuyên 04:00 tự gọi lại get_dashboard", async ({ page }) => {
      await page.clock.install({ time: new Date("2026-12-20T03:59:50+07:00") });
      let calls = 0;
      await mockLoggedInBackend(page);
      await page.route("**/rest/v1/rpc/get_dashboard", (route) => {
        calls++;
        return route.fulfill({ json: base });
      });
      await loginAndWaitHome(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(/Hôm nay/);
      const before = calls;
      await page.clock.fastForward(20_000); // qua 04:00 + đệm 5 giây
      await expect.poll(() => calls).toBeGreaterThan(before);
    });
  });

  const states = [
    ["thường", { ...base, exam_date: calendarOffset(30) }],
    ["đã xong", { ...base, due_count: 0, new_done_today: 10 }],
  ] as const;

  for (const [name, dash] of states) {
    test(`axe 0 vi phạm A/AA ở 1280px (${name})`, async ({ page }) => {
      await open(page, dash);
      await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(/Hôm nay/);
      await page.waitForTimeout(1400); // chờ hiện dần/đóng dấu xong để đo tương phản đúng
      const r = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
      expect(r.violations).toEqual([]);
    });
  }

  for (const width of [1280, 1440]) {
    test(`không tràn ngang ở ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, { ...base, exam_date: calendarOffset(30) });
      await expect(grid(page)).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });
  }
});

test.describe("trang chính (điện thoại 375px)", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  const states = [
    ["thường", { ...base, exam_date: calendarOffset(30) }],
    ["đã xong", { ...base, due_count: 0, new_done_today: 10 }],
  ] as const;

  for (const [name, dash] of states) {
    test(`không tràn ngang; axe 0 vi phạm (${name})`, async ({ page }) => {
      await open(page, dash);
      await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(/Hôm nay/);
      await expect(grid(page)).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await page.waitForTimeout(1400); // chờ hiện dần xong để đo tương phản đúng
      const r = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
      expect(r.violations).toEqual([]);
    });
  }
});

test.describe("trang chính: tiếp tục lộ trình", () => {
  test.use({ viewport: { width: 375, height: 812 } });
  const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
  // N5: 65 từ → 3 bài (22/22/21 từ, kanji 3 mỗi bài, ngữ pháp 2 mỗi bài).
  const cards = [
    ...range(65).map((i) => ({ id: `vocab:${i}`, kind: "vocab", level: "N5", sort_order: i })),
    ...range(9).map((i) => ({ id: `kanji:${i}`, kind: "kanji", level: "N5", sort_order: i })),
    ...range(6).map((i) => ({ id: `grammar:${i}`, kind: "grammar", level: "N5", sort_order: i })),
  ];
  const learnedFirst = [...range(22).map((i) => `vocab:${i}`), ...[1, 2, 3].map((i) => `kanji:${i}`), ...[1, 2].map((i) => `grammar:${i}`), "vocab:23", "vocab:24"];

  async function setup(page: Page, opts: { states?: string[]; cardsFail?: boolean; level?: string | null }) {
    await mockLoggedInBackend(page);
    await page.route("**/rest/v1/rpc/get_dashboard", (r) => r.fulfill({ json: { ...base, level: opts.level === undefined ? "N5" : opts.level } }));
    await page.route("**/rest/v1/cards**", (r) => (opts.cardsFail ? r.abort("failed") : r.fulfill({ json: cards })));
    await page.route("**/rest/v1/card_states**", (r) => r.fulfill({ json: (opts.states ?? []).map((card_id) => ({ card_id })) }));
    await loginAndWaitHome(page);
  }

  test("hiện bài kế tiếp với % và link đúng; không tràn ngang", async ({ page }) => {
    await setup(page, { states: learnedFirst });
    const link = page.getByTestId("home-lesson-continue");
    await expect(link).toContainText("Lộ trình N5 · Bài 2");
    await expect(link).toContainText("2/27 mục đã học");
    await expect(link).toHaveAttribute("href", "/lo-trinh/n5/2");
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    if (process.env.HOME_LESSON_SHOTS) {
      await page.waitForTimeout(1400);
      await page.screenshot({ path: `${process.env.HOME_LESSON_SHOTS}/home-375.png`, fullPage: true });
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${process.env.HOME_LESSON_SHOTS}/home-1280.png`, fullPage: true });
    }
  });

  test("cấp hồ sơ null dùng N5", async ({ page }) => {
    await setup(page, { level: null });
    await expect(page.getByTestId("home-lesson-continue")).toContainText("Lộ trình N5 · Bài 1");
  });

  test("lỗi tải cards: không hiện thẻ, trang chính vẫn bình thường", async ({ page }) => {
    await setup(page, { cardsFail: true });
    await expect(page.getByRole("link", { name: "Bắt đầu ôn" })).toBeVisible();
    await page.waitForTimeout(2500);
    await expect(page.getByTestId("home-lesson-continue")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Đường đi hôm nay" })).toBeVisible();
  });

  test("đã học hết: Đã đi hết lộ trình", async ({ page }) => {
    await setup(page, { states: cards.map((c) => c.id) });
    const link = page.getByTestId("home-lesson-continue");
    await expect(link).toContainText("Đã đi hết lộ trình N5");
    await expect(link).toHaveAttribute("href", "/lo-trinh");
  });
});

function dayOffsetFrom(day: string, delta: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

test.describe("trang chính: đường đi hôm nay đánh dấu trạm đã làm", () => {
  test.use({ viewport: { width: 375, height: 812 } });
  const todayStr = dayOffset(0);
  const dash = { ...base, due_count: 0, new_done_today: 10, studied_today: true };
  const link = (page: Page, name: string | RegExp) => page.getByRole("region", { name: "Đường đi hôm nay" }).or(page.locator("main")).getByRole("link", { name }).first();

  async function setup(page: Page, o: { quiz?: unknown; quizFail?: boolean; attempts?: unknown[] }) {
    await mockLoggedInBackend(page);
    await page.route("**/rest/v1/rpc/get_dashboard", (r) => r.fulfill({ json: dash }));
    await page.route("**/rest/v1/quiz_attempts**", (r) => (o.quizFail ? r.abort("failed") : r.fulfill({ json: o.quiz ?? [] })));
    await page.route("**/rest/v1/reading_attempts**", (r) => r.fulfill({ json: o.attempts ?? [] }));
    await page.route("**/rest/v1/reading_passages**", (r) => r.fulfill({ json: [{ id: "r1", kind: "reading" }, { id: "l1", kind: "listening" }] }));
    await loginAndWaitHome(page);
    await expect(page.getByRole("heading", { name: "Đường đi hôm nay" })).toBeVisible();
  }

  test("có lượt trắc nghiệm hôm nay: Kiểm tra nhanh đã xong", async ({ page }) => {
    await setup(page, { quiz: [{ study_date: todayStr }] });
    await expect(link(page, /^Kiểm tra nhanh/)).toHaveAccessibleName("Kiểm tra nhanh Đã xong");
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    if (process.env.PATH_DONE_SHOTS) {
      await page.waitForTimeout(1400);
      await page.screenshot({ path: `${process.env.PATH_DONE_SHOTS}/path-done-375.png`, fullPage: true });
    }
  });

  test("không có lượt hôm nay: Kiểm tra nhanh chưa làm", async ({ page }) => {
    await setup(page, { quiz: [] });
    await expect(link(page, /^Kiểm tra nhanh/)).toHaveAccessibleName(/chưa làm|nên làm tiếp/);
  });

  test("lỗi tải tín hiệu: trang vẫn bình thường, trạm giữ chưa làm", async ({ page }) => {
    await setup(page, { quizFail: true });
    await page.waitForTimeout(1500);
    await expect(link(page, /^Kiểm tra nhanh/)).toHaveAccessibleName(/chưa làm|nên làm tiếp/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(/Hôm nay/);
  });

  // Cố định giờ (10:00 giờ máy, trước/sau ranh giới 04:00 đều là cùng ngày) để biết kỹ năng gợi ý.
  for (const [day, label, right, wrong] of [
    ["2026-12-22", "Luyện đọc", "r1", "l1"],
    ["2026-12-23", "Luyện nghe", "l1", "r1"],
  ] as const) {
    test(`${label} (${day}): xong khi có lượt đúng loại hôm nay, không xong với loại khác`, async ({ page }) => {
      await page.clock.setFixedTime(new Date(`${day}T10:00:00`));
      await setup(page, { attempts: [{ passage_id: wrong, study_date: day }] });
      await page.waitForTimeout(1500);
      await expect(link(page, new RegExp(`^${label}`))).not.toHaveAccessibleName(/Đã xong/);
      await page.unroute("**/rest/v1/reading_attempts**");
      await page.route("**/rest/v1/reading_attempts**", (r) => r.fulfill({ json: [{ passage_id: right, study_date: day }] }));
      await page.reload();
      await expect(link(page, new RegExp(`^${label}`))).toHaveAccessibleName(`${label} Đã xong`);
    });
  }

  // Ngữ pháp / nói / kaiwa: dấu cục bộ theo ngày. 2026-12-21 Thứ Hai, 24 Thứ Năm, 25 Thứ Sáu.
  const UID = "00000000-0000-4000-8000-000000000001";
  for (const [day, label, skill] of [
    ["2026-12-21", "Luyện ngữ pháp", "ngu-phap"],
    ["2026-12-24", "Luyện nói", "noi"],
    ["2026-12-25", "Luyện kaiwa", "kaiwa"],
  ] as const) {
    test(`${label} (${day}): xong khi có dấu hôm nay, chưa làm khi dấu của hôm qua`, async ({ page }) => {
      await page.clock.setFixedTime(new Date(`${day}T10:00:00`));
      const prev = dayOffsetFrom(day, -1);
      await page.addInitScript(
        ([k, v]) => {
          if (!localStorage.getItem(k)) localStorage.setItem(k, v);
        },
        [`nihongo:skill-day:${UID}`, JSON.stringify({ date: prev, skills: [skill] })],
      );
      await setup(page, {});
      await page.waitForTimeout(1500);
      await expect(link(page, new RegExp(`^${label}`))).not.toHaveAccessibleName(/Đã xong/);
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [`nihongo:skill-day:${UID}`, JSON.stringify({ date: day, skills: [skill] })]);
      await page.reload();
      await expect(link(page, new RegExp(`^${label}`))).toHaveAccessibleName(`${label} Đã xong`);
    });
  }
});
