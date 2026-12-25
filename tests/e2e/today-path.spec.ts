import { expect, test, type Page } from "@playwright/test";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

/**
 * "Đường đi hôm nay": làm xong một bài ngữ pháp / nói / kaiwa trên giao diện thì trạm "Luyện kỹ năng"
 * ở trang chính hiện "Đã xong" (dấu localStorage `nihongo:skill-day:<uid>`, xem src/lib/learning/skill-day.ts).
 * Kỹ năng gợi ý xoay theo thứ: T2 ngữ pháp, T5 nói, T6 kaiwa (2026-12-21 = Thứ Hai).
 */
const UID = "00000000-0000-4000-8000-000000000001";
const KEY = `nihongo:skill-day:${UID}`;

const CASES = [
  { skill: "ngu-phap", label: "Luyện ngữ pháp", day: "2026-12-21", otherDay: "2026-12-22" },
  { skill: "noi", label: "Luyện nói", day: "2026-12-24", otherDay: "2026-12-25" },
  { skill: "kaiwa", label: "Luyện kaiwa", day: "2026-12-25", otherDay: "2026-12-24" },
] as const;

const dash = {
  due_count: 0,
  new_done_today: 10,
  new_per_day: 10,
  review_limit: 100,
  streak: 3,
  total_days: 5,
  xp_total: 100,
  xp_today: 10,
  median_seconds_7d: null,
  exam_date: null,
  studied_today: true,
  level: "N5",
  study_days_35: [],
};

const GRAMMAR = {
  point_id: "wa-desu",
  level: "N5",
  sort: 1,
  title: "AはBです",
  pattern: "N1 は N2 です",
  meaning_vi: "A là B",
  explanation: [{ heading: "Cách dùng", body: "Dùng để nói A là B." }],
  notes: [],
  examples: [{ ja: "私は学生です。", ruby: "私[わたし]は学生[がくせい]です。", vi: "Tôi là sinh viên." }],
  exercises: [
    { type: "cloze", prompt_ja: "私＿＿学生です。", answer: "は", choices: ["は", "が", "を", "に"], vi: "Tôi là sinh viên." },
    { type: "cloze", prompt_ja: "これ＿＿本です。", answer: "は", choices: ["を", "は", "で", "と"], vi: "Đây là quyển sách." },
  ],
  card_id: "grammar:wa-desu",
  cards: { published: true },
};

const line = (speaker: string, ja: string, vi: string) => ({ speaker, ja, ruby: ja, vi });
const LISTENING = {
  id: "nghe-n5-a",
  kind: "listening",
  level: "N5",
  sort: 1,
  title: "Bài nghe A",
  title_ja: "コンビニで",
  title_ruby: "コンビニで",
  topic: "mua sắm",
  scene_vi: "Minh mua đồ.",
  speakers: [
    { id: "a", name: "てんいん", name_vi: "Nhân viên" },
    { id: "b", name: "ミン", name_vi: "Minh" },
  ],
  paragraphs: [[line("a", "いらっしゃいませ。", "Xin mời."), line("b", "パンをください。", "Cho tôi bánh mì.")], [line("a", "百円です。", "Một trăm yên.")]],
  glossary: [],
  questions: [],
};

const opt = (ja: string, correct: boolean) => ({ ja, ruby: ja, vi: `Dịch: ${ja}`, correct, feedback_vi: correct ? "Đúng." : "Chưa đúng." });
const KAIWA = {
  id: "kaiwa-n5-a",
  level: "N5",
  sort: 1,
  title: "Kịch bản A",
  title_ja: "コンビニで",
  title_ruby: "コンビニで",
  scene_vi: "Bạn mua đồ uống.",
  role_vi: "Bạn là khách hàng.",
  speakers: [
    { id: "p", name: "てんいん", name_vi: "Nhân viên" },
    { id: "u", name: "あなた", name_vi: "Bạn" },
  ],
  turns: [
    { speaker: "p", ja: "いらっしゃいませ。", ruby: "いらっしゃいませ。", vi: "Xin mời." },
    { speaker: "u", options: [opt("このお茶をください。", true), opt("このお茶はください。", false)] },
  ],
};

/** Giả PostgREST đọc một hàng (accept vnd.pgrst.object) hoặc danh sách, lọc theo id. */
function table(rows: Record<string, unknown>[], idCol: string) {
  return (r: import("@playwright/test").Route) => {
    const url = new URL(r.request().url());
    const id = url.searchParams.get(idCol);
    const out = id ? rows.filter((x) => `eq.${x[idCol]}` === id) : rows;
    const single = (r.request().headers()["accept"] ?? "").includes("vnd.pgrst.object");
    if (single) {
      return out[0]
        ? r.fulfill({ contentType: "application/vnd.pgrst.object+json", json: out[0] })
        : r.fulfill({ status: 406, contentType: "application/json", json: { code: "PGRST116", message: "0 rows" } });
    }
    return r.fulfill({ json: out });
  };
}

async function setup(page: Page, day: string) {
  await page.clock.setFixedTime(new Date(`${day}T10:00:00`));
  // Giọng giả để phát âm không cản luồng.
  await page.addInitScript(() => {
    class U {
      text: string;
      onend?: () => void;
      constructor(t: string) {
        this.text = t;
      }
    }
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: U });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => [{ name: "Fake", lang: "ja-JP", localService: true, default: false, voiceURI: "Fake" }],
        speak: (u: U) => setTimeout(() => u.onend?.(), 20),
        cancel: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    });
  });
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/rpc/get_dashboard", (r) => r.fulfill({ json: dash }));
  await page.route("**/rest/v1/quiz_attempts**", (r) => r.fulfill({ json: [] }));
  await page.route("**/rest/v1/reading_attempts**", (r) => r.fulfill({ json: [] }));
  await page.route("**/rest/v1/reading_passages**", (r) => table([LISTENING], "id")(r));
  await page.route("**/rest/v1/grammar_details**", (r) => table([GRAMMAR], "point_id")(r));
  await page.route("**/rest/v1/kaiwa_scripts**", (r) => table([KAIWA], "id")(r));
  await page.route("**/rest/v1/card_states**", (r) => r.fulfill({ json: [] }));
  await page.route("**/rest/v1/rpc/get_today_queue", (r) => r.fulfill({ json: { due: [], new_done_today: 0, new_candidates: [] } }));
}

async function doSkill(page: Page, skill: (typeof CASES)[number]["skill"]) {
  if (skill === "ngu-phap") {
    await page.goto("/ngu-phap/wa-desu");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("AはBです");
    await page.getByRole("group", { name: "Đáp án câu 1" }).getByRole("button", { name: "は" }).click();
    await page.getByRole("group", { name: "Đáp án câu 2" }).getByRole("button", { name: "は" }).click();
    await expect(page.getByText("Đúng 2/2 câu")).toBeVisible();
  } else if (skill === "noi") {
    await page.goto("/noi/nghe-n5-a");
    await expect(page.getByTestId("line-meta")).toContainText("Câu 1/3");
    await page.getByRole("button", { name: "Đánh dấu đã luyện" }).click();
    await expect(page.getByRole("button", { name: "Đã luyện câu này" })).toBeVisible();
  } else {
    await page.goto("/kaiwa/kaiwa-n5-a");
    await page.getByRole("button", { name: "Bắt đầu" }).click();
    await page.getByRole("button", { name: /お茶 を ください|お茶を ください|このお茶をください/ }).first().click();
    await expect(page.getByRole("heading", { name: "Hoàn thành!" })).toBeVisible();
  }
  // Dấu được ghi trong effect: chờ có rồi mới về trang chính.
  await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), KEY)).toContain(`"${skill}"`);
}

const station = (page: Page, label: string) => page.getByRole("main").getByRole("link", { name: new RegExp(`^${label}`) }).first();
// Trạm chưa xong: tên kết thúc bằng trạng thái sr-only (today-path.ts STATE_TEXT).
const NOT_DONE = /, (chưa làm|nên làm tiếp)$/;
const path = (page: Page) => page.getByRole("heading", { name: "Đường đi hôm nay" });

test.use({ viewport: { width: 375, height: 812 } });

for (const c of CASES) {
  test(`${c.label} (${c.day}): làm xong bài thật thì trạm hiện Đã xong`, async ({ page }) => {
    await setup(page, c.day);
    await loginAndWaitHome(page);
    await expect(path(page)).toBeVisible();
    await expect(station(page, c.label)).not.toHaveAccessibleName(/Đã xong/);

    await doSkill(page, c.skill);
    await page.goto("/");
    await expect(path(page)).toBeVisible();
    await expect(station(page, c.label)).toHaveAccessibleName(`${c.label} Đã xong`);
  });

  test(`${c.label}: dấu của hôm qua không làm trạm hôm nay xong`, async ({ page }) => {
    const d = new Date(`${c.day}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() - 1);
    const yesterday = d.toISOString().slice(0, 10);
    await page.addInitScript(
      ([k, v]) => {
        if (!localStorage.getItem(k)) localStorage.setItem(k, v);
      },
      [KEY, JSON.stringify({ date: yesterday, skills: [c.skill] })],
    );
    await setup(page, c.day);
    await loginAndWaitHome(page);
    await expect(path(page)).toBeVisible();
    await expect(station(page, c.label)).toBeVisible();
    await expect(station(page, c.label)).toHaveAccessibleName(NOT_DONE);
  });

  test(`${c.label}: dấu của userId khác không làm trạm xong`, async ({ page }) => {
    await page.addInitScript(
      ([k, v]) => {
        if (!localStorage.getItem(k)) localStorage.setItem(k, v);
      },
      [`nihongo:skill-day:99999999-0000-4000-8000-000000000002`, JSON.stringify({ date: c.day, skills: [c.skill] })],
    );
    await setup(page, c.day);
    await loginAndWaitHome(page);
    await expect(path(page)).toBeVisible();
    await expect(station(page, c.label)).toBeVisible();
    await expect(station(page, c.label)).toHaveAccessibleName(NOT_DONE);
  });
}

test("làm ngữ pháp rồi sang ngày học sau (cùng kỹ năng gợi ý, +5 ngày): trạm không còn Đã xong", async ({ page }) => {
  await setup(page, "2026-12-21");
  await loginAndWaitHome(page);
  await doSkill(page, "ngu-phap");
  await page.goto("/");
  await expect(station(page, "Luyện ngữ pháp")).toHaveAccessibleName("Luyện ngữ pháp Đã xong");

  await page.clock.setFixedTime(new Date("2026-12-26T10:00:00")); // Thứ Bảy: xoay lại ngữ pháp
  await page.reload();
  await expect(path(page)).toBeVisible();
  await expect(station(page, "Luyện ngữ pháp")).toBeVisible();
  await expect(station(page, "Luyện ngữ pháp")).toHaveAccessibleName(NOT_DONE);
});
