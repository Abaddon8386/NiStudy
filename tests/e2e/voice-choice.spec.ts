import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { beginReview, loginAndWaitHome, mockLoggedInBackend } from "./helpers";
import { fakeVoices, utterances, type FakeVoice } from "./voices";

interface Queue {
  due: unknown[];
  new_done_today: number;
  new_candidates: unknown[];
}
const sample = JSON.parse(readFileSync("tests/fixtures/queue-sample.json", "utf8")) as Queue;
const queue: Queue = { ...sample, new_candidates: [] };

const VOICES: FakeVoice[] = [
  { name: "Kyoko giả" },
  { name: "Otoya giả" },
  { name: "Natural giả (mạng)", localService: false },
];
const SAMPLE = "こんにちは、いっしょに べんきょうしましょう";

async function openSettings(page: Page) {
  await mockLoggedInBackend(page);
  await loginAndWaitHome(page);
  await page.goto("/cai-dat");
  await expect(page.locator("#am-thanh")).toBeVisible();
  await openTune(page);
}

/** Mở khối "Tùy chỉnh giọng máy" (đóng mặc định; tự mở khi máy thiếu giọng). */
async function openTune(page: Page) {
  const t = page.getByRole("button", { name: "Tùy chỉnh giọng máy" });
  if ((await t.getAttribute("aria-expanded")) === "false") await t.click();
  await expect(t).toHaveAttribute("aria-expanded", "true");
}

async function openReview(page: Page) {
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/rpc/get_today_queue", (route) => route.fulfill({ json: queue }));
  await loginAndWaitHome(page);
  await page.getByRole("link", { name: "Bắt đầu ôn" }).click();
  await expect(page).toHaveURL(/\/on-tap$/);
  await beginReview(page);
  await page.keyboard.press("Space");
  await expect(page.getByText("がくせい").first()).toBeVisible();
}

const axe = async (page: Page) => {
  await page.waitForTimeout(700);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};
const stored = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key);

test.describe("chọn giọng đọc (V1)", () => {
  test("liệt kê mọi giọng ja, gắn nhãn cần mạng, nghe thử đúng giọng, axe sạch", async ({ page }) => {
    await fakeVoices(page, [...VOICES, { name: "English", lang: "en-US" }]);
    await openSettings(page);
    const group = page.getByRole("group", { name: "Giọng đọc" });
    await expect(group.getByRole("radio")).toHaveCount(3); // giọng en không có trong danh sách
    await expect(group.getByRole("radio", { name: /Kyoko giả/ })).toBeChecked(); // giọng tự chọn: ưu tiên chạy trên máy
    await expect(group.getByText("Cần mạng")).toHaveCount(1);
    await expect(group.getByRole("listitem").filter({ hasText: "Natural giả" })).toContainText("Cần mạng");

    const test2 = group.getByRole("button", { name: "Nghe thử giọng Otoya giả" });
    expect((await test2.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await test2.click();
    const u = await utterances(page);
    expect(u).toHaveLength(1);
    expect(u[0]).toMatchObject({ lang: "ja-JP", text: SAMPLE, voiceURI: "Otoya giả" });
    // Nghe thử không đổi giọng đã chọn.
    await expect(group.getByRole("radio", { name: /Kyoko giả/ })).toBeChecked();
    await axe(page);
  });

  test("chọn giọng: lưu theo voiceURI, bàn phím dùng được, giữ sau khi tải lại, áp lên nút phát âm", async ({ page }) => {
    await fakeVoices(page, VOICES);
    await openSettings(page);
    const group = page.getByRole("group", { name: "Giọng đọc" });
    await group.getByRole("radio", { name: /Kyoko giả/ }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(group.getByRole("radio", { name: /Otoya giả/ })).toBeChecked();
    expect(JSON.parse((await stored(page, "nihongo:voice"))!)).toEqual({ voiceURI: "Otoya giả", name: "Otoya giả" });
    await expect(page.getByTestId("voice-status")).toContainText("Otoya giả");

    await page.reload();
    await openTune(page);
    await expect(page.getByRole("group", { name: "Giọng đọc" }).getByRole("radio", { name: /Otoya giả/ })).toBeChecked();

    // Giọng đã chọn được dùng ở nút phát âm của thẻ ôn.
    await page.goto("/");
    await page.route("**/rest/v1/rpc/get_today_queue", (route) => route.fulfill({ json: queue }));
    await page.getByRole("link", { name: "Bắt đầu ôn" }).click();
    await beginReview(page);
    await page.keyboard.press("Space");
    await page.getByRole("button", { name: "Phát âm: がくせい" }).click();
    expect((await utterances(page)).at(-1)).toMatchObject({ text: "がくせい", voiceURI: "Otoya giả" });
  });

  test("giọng đã lưu không còn trên máy: dùng giọng tự chọn, không lỗi", async ({ page }) => {
    const errors: string[] = [];
    // Bỏ lỗi đăng ký service worker (bị chặn trong e2e, không liên quan).
    page.on("pageerror", (e) => !/waiting/.test(e.message) && errors.push(e.message));
    await fakeVoices(page, VOICES, { prefs: { "nihongo:voice": JSON.stringify({ voiceURI: "da-mat", name: "Da mat" }) } });
    await openSettings(page);
    await expect(page.getByRole("radio", { name: /Kyoko giả/ })).toBeChecked();
    await expect(page.getByTestId("voice-status")).toContainText("Kyoko giả");
    expect(errors).toEqual([]);
  });

  test("kiểu giọng: mặc định Tự nhiên, chọn Trẻ con lưu lại, nghe thử và nút phát âm dùng đúng cao độ/tốc độ", async ({ page }) => {
    await fakeVoices(page, VOICES);
    await openSettings(page);
    const styles = page.getByRole("group", { name: "Kiểu giọng" });
    await expect(styles.getByRole("radio")).toHaveCount(5);
    await expect(styles.getByRole("radio", { name: "Tự nhiên" })).toBeChecked();
    await expect(page.getByText(/chỉ chỉnh cao độ và tốc độ/)).toBeVisible();

    // Chọn kiểu: tự phát câu mẫu bằng kiểu vừa chọn (cao độ 1.5, tốc độ 0.9 x 1.05).
    await styles.getByText("Trẻ con", { exact: true }).click();
    expect(await stored(page, "nihongo:voice-style")).toBe("child");
    const u = (await utterances(page)).at(-1)!;
    expect(u.text).toBe(SAMPLE);
    expect(u.pitch).toBeCloseTo(1.5, 5);
    expect(u.rate).toBeCloseTo(0.945, 5);

    await page.reload();
    await openTune(page);
    await expect(page.getByRole("group", { name: "Kiểu giọng" }).getByRole("radio", { name: "Trẻ con" })).toBeChecked();
  });

  test("kiểu giọng áp lên thẻ ôn (Chậm rõ) và Tự nhiên không đổi tốc độ gốc", async ({ page }) => {
    await fakeVoices(page, VOICES, { prefs: { "nihongo:voice-style": "clear" } });
    await openReview(page);
    await page.getByRole("button", { name: "Phát âm: がくせい" }).click();
    const u = (await utterances(page)).at(-1)!;
    expect(u.pitch).toBe(1); // Chậm rõ không đổi cao độ
    expect(u.rate).toBeCloseTo(0.72, 5); // 0.9 x 0.8
  });

  test("công tắc Mỗi nhân vật một giọng: mặc định bật, lưu khi tắt", async ({ page }) => {
    await fakeVoices(page, VOICES);
    await openSettings(page);
    const sw = page.getByRole("switch", { name: "Mỗi nhân vật một giọng" });
    await expect(sw).toBeChecked();
    await sw.uncheck({ force: true });
    expect(await stored(page, "nihongo:voice-per-speaker")).toBe("0");
    await page.reload();
    await openTune(page);
    await expect(page.getByRole("switch", { name: "Mỗi nhân vật một giọng" })).not.toBeChecked();
  });

  test("giọng xuất hiện muộn (voiceschanged): danh sách hiện ra", async ({ page }) => {
    await fakeVoices(page, VOICES, { late: true });
    await openSettings(page);
    await expect(page.getByRole("radio", { name: /Kyoko giả/ })).toHaveCount(0);
    await page.evaluate(() => (window as unknown as { __showVoices: () => void }).__showVoices());
    await expect(page.getByRole("radio", { name: /Kyoko giả/ })).toBeChecked();
  });

  test("không có giọng tiếng Nhật: hướng dẫn cài giọng, không có danh sách chọn", async ({ page }) => {
    await fakeVoices(page, [{ name: "English", lang: "en-US" }]);
    await openSettings(page);
    await expect(page.getByText("Thiết bị chưa có giọng tiếng Nhật.")).toBeVisible({ timeout: 5000 });
    const help = page.getByTestId("voice-install-help");
    await expect(help).toContainText("Windows: Cài đặt, Thời gian và ngôn ngữ");
    await expect(help).toContainText("Android");
    await expect(help).toContainText("iPhone");
    await expect(page.getByRole("group", { name: "Giọng đọc" })).toHaveCount(0);
    await expect(page.getByRole("group", { name: "Kiểu giọng" })).toHaveCount(0);
    await axe(page);
  });

  for (const w of [375, 1440]) {
    test(`bố cục ${w}px: không tràn ngang, mục tiêu bấm đủ 44px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      await fakeVoices(page, VOICES);
      await openSettings(page);
      await expect(page.getByRole("radio", { name: /Kyoko giả/ })).toBeChecked();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      for (const label of await page.locator("#am-thanh label, #am-thanh li button").all()) {
        expect((await label.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);
      }
      await axe(page);
    });
  }
});
