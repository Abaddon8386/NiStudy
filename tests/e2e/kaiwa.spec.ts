import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { expireSessionKeepingShell, loginAndWaitHome, mockLoggedInBackend } from "./helpers";
import { expectJapaneseWrapsByPhrase } from "./jp-wrap";
import { fakeVoices, utterances } from "./voices";
import { fakeAudio, playedClips, routeManifest } from "./clips";

const opt = (ja: string, ruby: string, correct: boolean, fb: string) => ({ ja, ruby, vi: `Dịch: ${ja}`, correct, feedback_vi: fb });
const script = (id: string, level: string, sort: number, title: string) => ({
  id,
  level,
  sort,
  title,
  title_ja: "コンビニで",
  title_ruby: "コンビニで",
  scene_vi: "Bạn mua đồ uống ở cửa hàng tiện lợi.",
  role_vi: "Bạn là khách hàng.",
  speakers: [
    { id: "p", name: "てんいん", name_vi: "Nhân viên" },
    { id: "u", name: "あなた", name_vi: "Bạn" },
  ],
  turns: [
    { speaker: "p", ja: "いらっしゃいませ。", ruby: "いらっしゃいませ。", vi: "Xin mời quý khách." },
    {
      speaker: "u",
      options: [
        opt("このお茶をください。", "この お茶[ちゃ]を ください。", true, "Đúng: N を ください để mua hàng."),
        opt("このお茶はください。", "この お茶[ちゃ]は ください。", false, "Sai trợ từ: dùng を, không dùng は."),
        opt("このお茶をいます。", "この お茶[ちゃ]を います。", false, "います dùng cho người, không để mua đồ."),
      ],
    },
    { speaker: "p", ja: "ひゃくえんです。", ruby: "ひゃくえんです。", vi: "Một trăm yên ạ." },
    {
      speaker: "u",
      options: [
        opt("はい、どうぞ。", "はい、どうぞ。", true, "Đúng: đưa tiền khi được báo giá."),
        opt("いいえ、ありがとう。", "いいえ、ありがとう。", false, "Lạc ngữ cảnh: chưa trả lời câu báo giá."),
        opt("さようなら。", "さようなら。", false, "Chào tạm biệt quá sớm."),
      ],
    },
  ],
});

const ROWS = [script("kaiwa-n5-b", "N5", 2, "Kịch bản B"), script("kaiwa-n5-a", "N5", 1, "Kịch bản A"), script("kaiwa-n4-a", "N4", 1, "Kịch bản N4")];

async function mockKaiwa(page: Page, opts: { profileLevel?: string; rows?: typeof ROWS } = {}) {
  const backend = await mockLoggedInBackend(page);
  if (opts.profileLevel) backend.row.level = opts.profileLevel;
  await page.route("**/rest/v1/kaiwa_scripts**", (r) => {
    const url = new URL(r.request().url());
    const select = url.searchParams.get("select") ?? "";
    const id = url.searchParams.get("id");
    const lv = url.searchParams.get("level");
    let rows = (opts.rows ?? ROWS).slice();
    if (id) rows = rows.filter((x) => `eq.${x.id}` === id);
    if (lv) rows = rows.filter((x) => `eq.${x.level}` === lv);
    rows.sort((a, b) => a.sort - b.sort);
    const single = (r.request().headers()["accept"] ?? "").includes("vnd.pgrst.object");
    if (single) {
      return rows[0]
        ? r.fulfill({ contentType: "application/vnd.pgrst.object+json", json: rows[0] })
        : r.fulfill({ status: 406, contentType: "application/json", json: { code: "PGRST116", message: "0 rows" } });
    }
    if (!select.includes("turns")) {
      return r.fulfill({
        json: rows.map((x) => {
          const { turns, speakers, ...rest } = x;
          void turns;
          void speakers;
          return rest;
        }),
      });
    }
    return r.fulfill({ json: rows });
  });
}

interface Spoken {
  lang: string;
  text: string;
  pitch: number;
  rate: number;
}
interface SpeechWin {
  __spoken: Spoken[];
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
          w.__spoken.push({ lang: u.lang, text: u.text, pitch: u.pitch, rate: u.rate });
          setTimeout(() => u.onend?.(), 20);
        },
        cancel: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    });
  });
}

const spoken = (page: Page) => page.evaluate(() => (window as unknown as SpeechWin).__spoken);
const axe = async (page: Page) => {
  await page.waitForTimeout(700);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

const choose = (page: Page, text: string) => page.getByRole("button", { name: new RegExp(text) });

for (const [w, h] of [
  [1280, 800],
  [375, 812],
] as const) {
  test(`danh sách kaiwa ${w}px: theo sort, tab N4, axe sạch, không tràn ngang`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await mockKaiwa(page);
    await loginAndWaitHome(page);
    await page.goto("/kaiwa");
    await expect(page.getByRole("heading", { name: "Kaiwa", level: 1 })).toBeVisible();
    const items = page.getByRole("tabpanel").getByRole("listitem");
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toContainText("Kịch bản A");
    await expect(items.nth(1)).toContainText("Kịch bản B");
    await expect(items.nth(0)).not.toContainText("Đã hoàn thành");
    expect((await items.nth(0).getByRole("link").boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await axe(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.getByRole("tab", { name: "N4" }).click();
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText("Kịch bản N4");
  });
}

test("tab mặc định theo cấp hồ sơ N4", async ({ page }) => {
  await mockKaiwa(page, { profileLevel: "N4" });
  await loginAndWaitHome(page);
  await page.goto("/kaiwa");
  await expect(page.getByRole("tab", { name: "N4" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel").getByRole("listitem")).toHaveCount(1);
});

for (const [w, h] of [
  [1280, 800],
  [375, 812],
] as const) {
  test(`chơi kaiwa ${w}px: người kia tự đọc kana, chọn sai rồi đúng, tổng kết, hoàn thành nhớ sau reload`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await fakeSpeech(page);
    await mockKaiwa(page);
    await loginAndWaitHome(page);
    await page.goto("/kaiwa/kaiwa-n5-a");
    await expect(page.getByText("Vai của bạn:")).toBeVisible();
    await expect(page.getByText("Bạn là khách hàng.")).toBeVisible();
    await page.getByRole("button", { name: "Bắt đầu" }).click();

    // Lượt người kia tự đọc, bằng kana, pitch 1.0.
    await expect.poll(async () => (await spoken(page)).map((s) => s.text)).toEqual(["いらっしゃいませ。"]);
    expect((await spoken(page))[0]).toMatchObject({ lang: "ja-JP", pitch: 1 });

    // Chọn sai: đánh dấu và hiện feedback; chọn lại.
    await choose(page, "ちゃ は ください").click();
    await expect(page.locator("p.text-bad", { hasText: "Sai trợ từ: dùng を, không dùng は." })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Chưa đúng." })).toHaveCount(1);
    expect((await spoken(page)).length).toBe(1);
    await axe(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    // Chọn đúng: vào khung chat, đọc mẫu, hiện giải thích, có Tiếp.
    await choose(page, "ちゃ を ください").first().click();
    await expect.poll(async () => (await spoken(page)).map((s) => s.text)).toEqual(["いらっしゃいませ。", "この おちゃを ください。"]);
    await expect(page.getByText("Đúng: N を ください để mua hàng.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Ghi" }).first()).toBeVisible();
    await page.getByRole("button", { name: /^Tiếp/ }).click();
    await expect.poll(async () => (await spoken(page)).at(-1)?.text).toBe("ひゃくえんです。");

    // Lượt cuối: đúng ngay lần đầu.
    await choose(page, "はい、どうぞ").click();
    await expect(page.getByRole("heading", { name: "Hoàn thành!" })).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem("nihongo:skill-day:00000000-0000-4000-8000-000000000001")))
      .toContain('"skills":["kaiwa"]');
    await expect(page.getByText("Đúng ngay lần đầu: 1/2 lượt")).toBeVisible();
    await axe(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    // Luyện lại bắt đầu từ đầu.
    await page.getByRole("button", { name: "Luyện lại" }).click();
    await expect(page.getByRole("button", { name: "Bắt đầu" })).toBeVisible();

    // Hoàn thành được nhớ sau reload.
    await page.goto("/kaiwa");
    await expect(page.getByRole("tabpanel").getByRole("listitem").first()).toContainText("Đã hoàn thành 1/2");
    await page.reload();
    await expect(page.getByRole("tabpanel").getByRole("listitem").first()).toContainText("Đã hoàn thành 1/2");
  });
}

test("375px: câu kaiwa dài ngắt theo cụm, dấu 。 không đứng đầu dòng", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const s = script("kaiwa-n5-a", "N5", 1, "Kịch bản A");
  s.turns[0] = {
    speaker: "p",
    ja: "x",
    ruby: "いらっしゃいませ。 おはしは いりますか。 ぜんぶで 四百五十[よんひゃくごじゅう] 円[えん]です。 ふくろは いりますか。",
    vi: "Xin mời.",
  };
  await mockKaiwa(page, { rows: [s] });
  await loginAndWaitHome(page);
  await page.goto("/kaiwa/kaiwa-n5-a");
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await expect(page.getByText("いらっしゃいませ。").first()).toBeVisible();
  await expectJapaneseWrapsByPhrase(page.locator("main"));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test("bàn phím: Tab tới phương án và Enter để chọn", async ({ page }) => {
  await fakeSpeech(page);
  await mockKaiwa(page);
  await loginAndWaitHome(page);
  await page.goto("/kaiwa/kaiwa-n5-a");
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  const right = choose(page, "ちゃ を ください").first();
  await right.focus();
  await expect(right).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /^Tiếp/ })).toBeVisible();
});

test("không có giọng ja-JP: báo rõ, không có nút phát âm, vẫn chơi được bằng chữ", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { getVoices: () => [], speak() {}, cancel() {}, addEventListener() {}, removeEventListener() {} },
    });
  });
  await mockKaiwa(page);
  await loginAndWaitHome(page);
  await page.goto("/kaiwa/kaiwa-n5-a");
  await expect(page.getByText(/Thiết bị chưa có giọng tiếng Nhật/)).toBeVisible();
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await expect(page.getByText("いらっしゃいませ。")).toBeVisible();
  await expect(page.getByRole("button", { name: /Phát âm/ })).toHaveCount(0);
  await choose(page, "ちゃ を ください").first().click();
  await page.getByRole("button", { name: /^Tiếp/ }).click();
  await choose(page, "はい、どうぞ").click();
  await expect(page.getByText("Đúng ngay lần đầu: 2/2 lượt")).toBeVisible();
});

// Tái hiện lỗi "lệnh bấm chọn lượt nói đầu treo" khi chụp ảnh: giọng đọc thật của trình duyệt (không giả),
// chọn đáp án theo vị trí trong thẻ "Lượt của bạn" thay vì theo tên có furigana.
test("chọn lượt nói đầu theo vị trí, giọng đọc thật: nhận click ngay, không chờ giọng", async ({ page }) => {
  await mockKaiwa(page);
  await loginAndWaitHome(page);
  await page.goto("/kaiwa/kaiwa-n5-a");
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  const card = page.getByLabel("Lượt của bạn");
  await expect(card).toBeVisible();
  const first = card.getByRole("button").first();
  const t0 = Date.now();
  await first.click({ timeout: 5000 });
  expect(Date.now() - t0).toBeLessThan(3000);
  await expect(page.getByRole("button", { name: /^Tiếp/ })).toBeVisible();
});

test("kaiwa: đối tác và người học mỗi bên một giọng khi máy có 2 giọng ja", async ({ page }) => {
  await fakeVoices(page, [{ name: "Kyoko giả" }, { name: "Otoya giả" }]);
  await mockKaiwa(page);
  await loginAndWaitHome(page);
  await page.goto("/kaiwa/kaiwa-n5-a");
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await expect.poll(async () => (await utterances(page)).length).toBe(1);
  expect((await utterances(page))[0]).toMatchObject({ text: "いらっしゃいませ。", voiceURI: "Kyoko giả" });
  await choose(page, "ちゃ を ください").first().click();
  await expect.poll(async () => (await utterances(page)).length).toBe(2);
  expect((await utterances(page))[1]).toMatchObject({ text: "この おちゃを ください。", voiceURI: "Otoya giả" });
});

test("kaiwa bằng file giọng nhân vật: lượt đối tác và câu đúng của người học phát file theo chỉ số lượt; câu sai không phát", async ({ page }) => {
  await fakeSpeech(page);
  await fakeAudio(page);
  await routeManifest(page, {
    "kaiwa-n5-a": {
      speakers: ["p", "u"],
      texts: ["いらっしゃいませ。", "このおちゃをください。", "ひゃくえんです。", "はい、どうぞ。"],
    },
  });
  await mockKaiwa(page);
  await loginAndWaitHome(page);
  await page.goto("/kaiwa/kaiwa-n5-a");
  await expect(page.getByTestId("voice-credit")).toHaveText("Giọng: VOICEVOX:春日部つむぎ · VOICEVOX:玄野武宏");
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await expect.poll(async () => (await playedClips(page)).length).toBe(1);
  expect((await playedClips(page))[0].src).toBe("/audio/vv/a/kaiwa-n5-a/0.mp3");
  // Chọn sai: không phát gì.
  await choose(page, "ちゃ は ください").click();
  await expect(page.getByText("Chưa đúng.").first()).toBeVisible();
  expect(await playedClips(page)).toHaveLength(1);
  await choose(page, "ちゃ を ください").first().click();
  await expect.poll(async () => (await playedClips(page)).length).toBe(2);
  expect((await playedClips(page))[1]).toEqual({ src: "/audio/vv/a/kaiwa-n5-a/1.mp3", rate: 0.95, preservesPitch: true });
  await page.getByRole("button", { name: /^Tiếp/ }).click();
  await expect.poll(async () => (await playedClips(page)).length).toBe(3);
  expect((await playedClips(page))[2].src).toBe("/audio/vv/a/kaiwa-n5-a/2.mp3");
  expect(await (page.evaluate(() => (window as unknown as { __spoken: unknown[] }).__spoken))).toEqual([]);
});

test("token hết hạn và không làm mới được: hoàn thành kaiwa lưu vào khóa của userId từ AuthGuard", async ({ page }) => {
  test.setTimeout(120_000);
  const doneKey = "nihongo:kaiwa-done:00000000-0000-4000-8000-000000000001";
  await fakeSpeech(page);
  await mockKaiwa(page);
  await loginAndWaitHome(page);
  await expireSessionKeepingShell(page, ["/kaiwa", "/kaiwa/kaiwa-n5-a"]);

  await page.goto("/kaiwa/kaiwa-n5-a");
  await expect(page.getByText("Vai của bạn:")).toBeVisible({ timeout: 30_000 });
  await expect(page).toHaveURL(/\/kaiwa\/kaiwa-n5-a$/);
  await page.getByRole("button", { name: "Bắt đầu" }).click();
  await choose(page, "ちゃ を ください").first().click();
  await page.getByRole("button", { name: /^Tiếp/ }).click();
  await choose(page, "はい、どうぞ").click();
  await expect(page.getByRole("heading", { name: "Hoàn thành!" })).toBeVisible();

  // Tiến độ ghi vào khóa gắn userId (trước đây getSession trả null nên không ghi gì).
  await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), doneKey)).toContain('"kaiwa-n5-a"');
  const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("nihongo:kaiwa-done:")));
  expect(keys).toEqual([doneKey]);

  // Danh sách (cùng điều kiện phiên) hiện nhãn đã hoàn thành.
  await page.goto("/kaiwa");
  await expect(page.getByRole("tabpanel").getByRole("listitem").first()).toContainText("Đã hoàn thành 2/2", { timeout: 30_000 });
});
