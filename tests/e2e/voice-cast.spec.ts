import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";
import { fakeAudio, playedClips } from "./clips";
import { fakeVoices } from "./voices";

async function openSettings(page: Page) {
  await mockLoggedInBackend(page);
  await loginAndWaitHome(page);
  await page.goto("/cai-dat");
  await expect(page.locator("#am-thanh")).toBeVisible();
}
const stored = (page: Page) => page.evaluate(() => localStorage.getItem("nihongo:voice-cast"));
const axe = async (page: Page) => {
  await page.waitForTimeout(700);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};

test("Cài đặt Âm thanh: phần giọng máy gập sẵn, mở bằng nút, mục ngắn gọn", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await fakeVoices(page, [{ name: "Kyoko giả" }]);
  await openSettings(page);
  const btn = page.getByRole("button", { name: "Tùy chỉnh giọng máy" });
  await expect(btn).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("group", { name: "Giọng đọc" })).toBeHidden();
  await expect(page.getByRole("switch", { name: "Tự phát âm khi lật thẻ" })).toBeVisible();
  const h = await page.locator("#am-thanh").evaluate((el) => el.getBoundingClientRect().height);
  expect(h).toBeLessThan(1250);
  await btn.click();
  await expect(btn).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("group", { name: "Giọng đọc" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Kiểu giọng" })).toBeVisible();
});

for (const [w, h] of [
  [375, 812],
  [1440, 900],
] as const) {
  test(`Cài đặt ${w}px: nhóm giọng nhân vật có 3 dàn + Giọng của máy, mặc định dàn A, credit, vùng bấm ≥44px, axe sạch`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await fakeVoices(page, [{ name: "Kyoko giả" }]);
    await openSettings(page);
    const group = page.getByRole("group", { name: "Giọng nhân vật cho Nghe và Kaiwa" });
    await expect(group.getByRole("radio")).toHaveCount(4);
    await expect(group.getByRole("radio", { name: /Dàn A/ })).toBeChecked();
    await expect(group).toContainText("Giọng: Kasukabe Tsumugi · Kurono Takehiro (VOICEVOX)");
    await expect(group).toContainText("Giọng: Zundamon · Aoyama Ryusei (VOICEVOX)");
    await expect(group).toContainText("Giọng: Meimei Himari · Shikoku Metan · Kurono Takehiro (VOICEVOX)");
    await expect(page.getByTestId("cast-note")).toContainText("không đổi giọng nhân vật");
    for (const b of await group.getByRole("button", { name: /^Nghe thử/ }).all()) {
      expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    const sizes = await group.locator("span, p").evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(14);
    await axe(page);
  });
}

test("Cài đặt: chọn dàn được lưu và khôi phục sau khi tải lại; Giọng của máy", async ({ page }) => {
  await fakeVoices(page, [{ name: "Kyoko giả" }]);
  await openSettings(page);
  expect(await stored(page)).toBeNull();
  const group = page.getByRole("group", { name: "Giọng nhân vật cho Nghe và Kaiwa" });
  await group.getByRole("radio", { name: /Dàn C/ }).check({ force: true });
  await expect(group.getByRole("radio", { name: /Dàn C/ })).toBeChecked();
  expect(await stored(page)).toBe("c");
  await page.reload();
  await expect(page.getByRole("group", { name: "Giọng nhân vật cho Nghe và Kaiwa" }).getByRole("radio", { name: /Dàn C/ })).toBeChecked();
  await page.getByRole("group", { name: "Giọng nhân vật cho Nghe và Kaiwa" }).getByRole("radio", { name: /Giọng của máy/ }).check({ force: true });
  expect(await stored(page)).toBe("device");
  await page.reload();
  await expect(page.getByRole("radio", { name: /Giọng của máy/ })).toBeChecked();
});

test("Cài đặt: Nghe thử phát lần lượt file mẫu của từng giọng trong dàn; vẫn có khi máy không có giọng ja", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { getVoices: () => [], speak() {}, cancel() {}, addEventListener() {}, removeEventListener() {} },
    });
  });
  await fakeAudio(page);
  await openSettings(page);
  const group = page.getByRole("group", { name: "Giọng nhân vật cho Nghe và Kaiwa" });
  await expect(group).toBeVisible();
  await group.getByRole("button", { name: "Nghe thử Dàn B" }).click();
  await expect.poll(async () => (await playedClips(page)).length).toBe(2);
  expect((await playedClips(page)).map((c) => c.src)).toEqual(["/audio/vv/sample/zundamon.mp3", "/audio/vv/sample/ryusei.mp3"]);
  await group.getByRole("button", { name: "Nghe thử Dàn C" }).click();
  await expect.poll(async () => (await playedClips(page)).length).toBe(5);
  expect((await playedClips(page)).slice(2).map((c) => c.src)).toEqual([
    "/audio/vv/sample/himari.mp3",
    "/audio/vv/sample/metan.mp3",
    "/audio/vv/sample/takehiro.mp3",
  ]);
});

test("/nguon-du-lieu ghi credit VOICEVOX và nhân vật kèm liên kết điều khoản", async ({ page }) => {
  await page.goto("/nguon-du-lieu");
  const sec = page.getByTestId("voice-credits");
  await expect(sec).toBeVisible();
  for (const name of ["春日部つむぎ", "冥鳴ひまり", "ずんだもん", "四国めたん", "玄野武宏", "青山龍星"]) {
    await expect(sec).toContainText(`VOICEVOX:${name}`);
  }
  await expect(sec.getByRole("link", { name: "Điều khoản của phần mềm VOICEVOX" })).toHaveAttribute("href", "https://voicevox.hiroshiba.jp/term/");
  await expect(sec).not.toContainText("Tải");
  await axe(page);
});

test("file âm thanh dựng sẵn và manifest nằm ngoài precache của service worker", async ({ request }) => {
  const sw = await request.get("/serwist/sw.js");
  expect(sw.ok()).toBe(true);
  expect(await sw.text()).not.toContain("audio/vv");
});
