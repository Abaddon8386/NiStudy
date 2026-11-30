import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { emulateCapableDevice, loginViaForm, mockLoggedInBackend } from "./helpers";

// Các test ở đây kiểm chuyển động; CI có 4 nhân nên app sẽ tự tắt nếu không giả lập máy đủ mạnh.
test.beforeEach(async ({ page }) => {
  await emulateCapableDevice(page);
});

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const credits = JSON.parse(readFileSync("public/media/credits.json", "utf8")) as {
  file: string;
  poster?: string;
  caption: string;
  creator: string;
  license: string;
}[];

/** Các cảnh theo thứ tự: id, câu tiếng Nhật hiển thị (không furigana), cách đọc để phát âm. */
const SCENES = [
  { id: "mo-dau", ja: "はじめまして", reading: "はじめまして" },
  { id: "nghe", ja: "次は 新宿", reading: "つぎは しんじゅく" },
  { id: "noi", ja: "ラーメンを ください", reading: "ラーメンを ください" },
  { id: "kanji", ja: "学校", reading: "がっこう" },
  { id: "doc", ja: "出口", reading: "でぐち" },
  { id: "muc-tieu", ja: "頑張って", reading: "がんばって" },
] as const;

// Chuỗi học thuật/số liệu bị cấm trên trang (brief v4).
const BANNED = [
  "FSRS",
  "JLPT",
  "208",
  "668",
  "245",
  "Lại",
  "Khó",
  "Được",
  "Dễ",
  "âm đục",
  "âm ghép",
  "lịch ôn",
  "Hiragana",
  "Katakana",
  "ôn đúng lúc",
];

/** Cuộn hết trang để mọi khối hiện dần, rồi về đầu. */
async function scrollThrough(page: Page) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = await page.evaluate(() => Math.round(innerHeight * 0.7));
  for (let y = 0; y <= h; y += step) {
    await page.evaluate((y) => scrollTo(0, y), y);
    await page.waitForTimeout(60);
  }
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(1300); // chờ hiện dần xong để axe đo tương phản đúng
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Giả speechSynthesis có một giọng ja-JP (hoặc không giọng): speak ghi `lang|text` vào window.__spoken. */
async function fakeSpeech(page: Page, withVoice: boolean) {
  await page.addInitScript((withVoice) => {
    const w = window as unknown as { __spoken: string[] };
    w.__spoken = [];
    const voices = withVoice ? [{ name: "Fake JA", lang: "ja-JP", localService: true, default: false, voiceURI: "Fake JA" }] : [];
    class FakeUtterance {
      text: string;
      lang = "";
      rate = 1;
      voice: unknown = null;
      onend?: () => void;
      constructor(text: string) {
        this.text = text;
      }
    }
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: FakeUtterance });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => voices,
        speak: (u: { text: string; lang: string; onend?: () => void }) => {
          w.__spoken.push(`${u.lang}|${u.text}`);
          setTimeout(() => u.onend?.(), 50);
        },
        cancel: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    });
  }, withVoice);
}
const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken);

test.describe("điều hướng", () => {
  test("chưa đăng nhập mở / thì tới /gioi-thieu", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/gioi-thieu$/);
    await expect(page.getByRole("heading", { level: 1, name: "Tiếng Nhật, bắt đầu từ hôm nay." })).toBeVisible();
  });

  test("CTA chính dẫn tới /dang-ky; có nút Đăng nhập", async ({ page }) => {
    await page.goto("/gioi-thieu");
    const main = page.locator("main");
    const cta = main.getByRole("link", { name: "Học miễn phí" }).first();
    await expect(cta).toHaveAttribute("href", "/dang-ky");
    await expect(main.getByRole("link", { name: "Đăng nhập" }).first()).toHaveAttribute("href", "/dang-nhap");
    await expect(main.getByRole("link", { name: "Bắt đầu", exact: true })).toHaveAttribute("href", "/dang-ky");
    await cta.click();
    await expect(page).toHaveURL(/\/dang-ky$/);
  });

  test("đã đăng nhập vẫn xem được, nút đổi thành Vào học", async ({ page }) => {
    await mockLoggedInBackend(page);
    await page.route("**/rest/v1/rpc/**", (r) => r.fulfill({ json: {} }));
    await loginViaForm(page);
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/gioi-thieu");
    await expect(page).toHaveURL(/\/gioi-thieu$/);
    const go = page.locator("main").getByRole("link", { name: "Vào học" }).first();
    await expect(go).toHaveAttribute("href", "/");
    await expect(page.locator("main").getByRole("link", { name: "Học miễn phí" })).toHaveCount(0);
  });

  test("màn đăng nhập và đăng ký có liên kết Tìm hiểu Nihongo", async ({ page }) => {
    for (const path of ["/dang-nhap", "/dang-ky"]) {
      await page.goto(path);
      await expect(page.getByRole("link", { name: "Tìm hiểu Nihongo" })).toHaveAttribute("href", "/gioi-thieu");
    }
  });
});

test.describe("nội dung và cấu trúc", () => {
  test("đúng một main, một h1, đủ cảnh; câu Nhật to và có lang=ja; chữ Nhật trần đều trong lang=ja", async ({ page }) => {
    await page.goto("/gioi-thieu");
    await expect(page.locator("main")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveCount(1);
    for (const name of ["Nghe", "Nói", "Kanji", "Đọc", "Đỗ N5. Rồi N4.", "Nhìn thử app", "Gõ âm Hán Việt", "Chuyến đi bắt đầu ở đây."]) {
      await expect(page.getByRole("heading", { level: 2, name })).toBeAttached();
    }
    for (const sc of SCENES) {
      const line = page.locator(`#${sc.id} .sc-ja`);
      await expect(line).toHaveAttribute("lang", "ja");
      // Văn bản hiển thị không kể furigana (<rt>) và <rp>.
      const base = await line.evaluate((el) => {
        const c = el.cloneNode(true) as HTMLElement;
        c.querySelectorAll("rt, rp").forEach((n) => n.remove());
        return (c.textContent ?? "").trim();
      });
      expect(base).toBe(sc.ja);
    }
    // Câu tiếng Nhật là chữ lớn nhất trang: không nhỏ hơn bất kỳ chữ tiếng Việt nào.
    const sizes = await page.evaluate(() => {
      const px = (el: Element) => parseFloat(getComputedStyle(el).fontSize);
      const ja = Math.min(...[...document.querySelectorAll(".sc-ja")].map(px));
      const vi = Math.max(...[...document.querySelectorAll("main h1, .sc-h2, .sc-vi, .sc-hv, .app-h, .hv-h")].map(px));
      return { ja, vi };
    });
    expect(sizes.ja).toBeGreaterThanOrEqual(sizes.vi);
    const bare = await page.evaluate(() => {
      const re = /[぀-ヿ一-鿿]/;
      const out: string[] = [];
      const walker = document.createTreeWalker(document.querySelector("main")!, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement!;
        if (!re.test(n.textContent ?? "") || el.closest("[lang='ja']") || el.closest(".sr-only, [aria-hidden='true']")) continue;
        out.push((n.textContent ?? "").trim());
      }
      return out;
    });
    expect(bare).toEqual([]);
  });

  test("không có chuỗi học thuật bị cấm; chữ tiếng Việt mỗi cảnh <= 12 từ (không tính nút/liên kết/ô tra cứu)", async ({ page }) => {
    await page.goto("/gioi-thieu");
    const text = await page.locator("main").innerText();
    for (const b of BANNED) expect(text, b).not.toContain(b);
    const counts = await page.evaluate(() => {
      const words = (root: Element) => {
        const c = root.cloneNode(true) as HTMLElement;
        c.querySelectorAll("a, button, [lang='ja'], .sr-only, rt, rp, .lp-lookup").forEach((n) => n.remove());
        return (c.textContent ?? "").trim().split(/\s+/).filter(Boolean).length;
      };
      return [...document.querySelectorAll("main section")].map((s) => ({ id: s.id || s.className, n: words(s) }));
    });
    expect(counts.length).toBe(9);
    for (const c of counts) expect(c.n, c.id).toBeLessThanOrEqual(12);
    // Không đoạn văn: không thẻ <p> nào quá 8 từ trong main.
    const longest = await page.evaluate(() =>
      Math.max(...[...document.querySelectorAll("main p")].map((p) => (p.textContent ?? "").trim().split(/\s+/).filter(Boolean).length)),
    );
    expect(longest).toBeLessThanOrEqual(8);
  });

  test("ảnh nền trang trí (alt rỗng); mọi media dùng đều có trong credits.json và được ghi nguồn ở chân trang", async ({ page }) => {
    const media = new Set<string>();
    page.on("request", (r) => {
      const m = /\/media\/([\w-]+\.(?:webp|mp4|webm))/.exec(decodeURIComponent(r.url()));
      if (m) media.add(m[1]);
    });
    await page.goto("/gioi-thieu");
    const alts = await page.locator("main img").evaluateAll((els) => els.map((e) => e.getAttribute("alt")));
    expect(alts.length).toBeGreaterThanOrEqual(1);
    expect(alts.every((a) => a === "")).toBe(true);
    await scrollThrough(page);
    const known = new Set(credits.flatMap((c) => [c.file.replace("/media/", ""), c.poster?.replace("/media/", "") ?? ""]));
    for (const f of media) {
      expect(known.has(f) || known.has(f.replace(/\.webm$/, ".mp4")), f).toBe(true);
    }
    // Chân trang nêu tác giả và giấy phép của từng ảnh/video đã dùng.
    const foot = await page.locator(".lp-foot-credit").innerText();
    const used = credits.filter((c) =>
      [...media].some((f) => c.file.endsWith(f.replace(/\.webm$/, ".mp4")) || c.poster?.endsWith(f)),
    );
    expect(used.length).toBeGreaterThanOrEqual(5);
    for (const c of used) {
      expect(foot, c.file).toContain(c.creator.split(",")[0]);
      expect(foot, c.file).toContain(c.license);
    }
  });

  test("/nguon-du-lieu có mục Hình ảnh và video khớp credits.json", async ({ page }) => {
    await page.goto("/nguon-du-lieu");
    const section = page.locator("section", { has: page.getByRole("heading", { name: "Hình ảnh và video" }) });
    await expect(section).toHaveCount(1);
    await expect(section.locator("li")).toHaveCount(credits.length);
    for (const c of credits) {
      const item = section.locator("li").filter({ hasText: c.caption });
      await expect(item).toHaveCount(1);
      await expect(item).toContainText(`Giấy phép: ${c.license}`);
    }
  });
});

test.describe("thứ sống: nút loa mỗi cảnh", () => {
  test("bấm loa đọc đúng câu kana của từng cảnh", async ({ page }) => {
    await fakeSpeech(page, true);
    await page.goto("/gioi-thieu");
    for (const [i, sc] of SCENES.entries()) {
      const btn = page.locator(`#${sc.id}`).getByRole("button", { name: `Phát âm: ${sc.reading}` });
      await btn.scrollIntoViewIfNeeded();
      expect((await btn.boundingBox())!.width).toBeGreaterThanOrEqual(44);
      await btn.click();
      await expect.poll(async () => (await spoken(page)).length).toBe(i + 1);
      expect((await spoken(page))[i]).toBe(`ja-JP|${sc.reading}`);
    }
    // Cảnh cuối (mời đăng ký) cũng nói được.
    await page.getByRole("button", { name: "Phát âm: いってきます" }).click();
    await expect.poll(async () => (await spoken(page)).at(-1)).toBe("ja-JP|いってきます");
  });

  test("không có giọng tiếng Nhật: không hiện nút loa, câu vẫn đọc được", async ({ page }) => {
    await fakeSpeech(page, false);
    await page.goto("/gioi-thieu");
    await expect(page.locator(".sc-ja").first()).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page.locator(".sc-listen")).toHaveCount(0);
  });
});

test.describe("thứ sống: tra âm Hán Việt", () => {
  test("dùng được hoàn toàn bằng bàn phím", async ({ page }) => {
    await page.goto("/gioi-thieu");
    const input = page.getByLabel("Âm Hán Việt bạn biết");
    await input.focus();
    await page.keyboard.press("Control+A");
    await page.keyboard.type("thoi gian");
    const hits = page.locator(".lp-lookup-hits li");
    await expect(hits.first()).toContainText("時間");
    await expect(hits.first()).toContainText("THỜI GIAN");
    await expect(page.getByRole("status").filter({ hasText: "khớp" })).toContainText("thoi gian");

    // Tab sang gợi ý đầu tiên rồi Enter.
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "học sinh" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(input).toHaveValue("học sinh");
    await expect(page.getByRole("button", { name: "học sinh" })).toHaveAttribute("aria-pressed", "true");
    await expect(hits.first()).toContainText("学生");

    await input.fill("zzz");
    await expect(hits).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "Chưa có" })).toBeVisible();
  });
});

test.describe("chuyển động", () => {
  test("reduced-motion: ảnh tĩnh, không video, không Ken Burns, không nút dừng, cảnh không ghim, nội dung đủ", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.goto("/gioi-thieu");
    await expect(page.locator("h1")).toBeVisible();
    await page.waitForTimeout(500);
    const state = await page.evaluate(() => ({
      videos: document.querySelectorAll("main video").length,
      fx: document.querySelector(".lp")!.hasAttribute("data-fx"),
      kb: [...document.querySelectorAll(".sc-img")].map((e) => getComputedStyle(e).animationName),
      pos: [...document.querySelectorAll(".lp-scenes > .sc")].map((e) => getComputedStyle(e).position),
      lenis: document.documentElement.classList.contains("lenis"),
      hidden: [...document.querySelectorAll("[data-motion], .sc-ja, .sc-vi")].filter((e) => Number(getComputedStyle(e).opacity) < 1).length,
    }));
    expect(state.videos).toBe(0);
    expect(state.fx).toBe(false);
    expect(state.kb.every((k) => k === "none")).toBe(true);
    expect(state.pos.every((p) => p === "relative")).toBe(true);
    expect(state.lenis).toBe(false);
    expect(state.hidden).toBe(0);
    await expect(page.getByRole("button", { name: /chuyển động/ })).toHaveCount(0);
    for (const sc of SCENES) await expect(page.locator(`#${sc.id} .sc-ja`)).toBeAttached();
    await ctx.close();
  });

  test("tắt JS: nội dung hiện đủ, không kẹt ẩn", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.goto("/gioi-thieu");
    await expect(page.locator("html")).not.toHaveClass(/motion-ready/);
    await expect(page.locator("h1")).toBeVisible();
    for (const sc of SCENES) {
      const line = page.locator(`#${sc.id} .sc-ja`);
      await line.scrollIntoViewIfNeeded();
      await expect(line).toBeVisible();
    }
    for (const name of ["Nhìn thử app", "Gõ âm Hán Việt", "Chuyến đi bắt đầu ở đây."]) {
      const h = page.getByRole("heading", { level: 2, name });
      await h.scrollIntoViewIfNeeded();
      await expect(h).toBeVisible();
    }
    // Kết quả mặc định của ô tra cứu có sẵn trong HTML.
    await expect(page.locator(".lp-lookup-hits li").first()).toContainText("学");
    const opacities = await page.locator("[data-motion], .sc-ja, .sc-vi").evaluateAll((els) => els.map((e) => Number(getComputedStyle(e).opacity)));
    expect(opacities.every((o) => o === 1)).toBe(true);
    await expect(page.getByRole("button", { name: /chuyển động/ })).toHaveCount(0);
    await ctx.close();
  });

  test("chế độ thường 1280px: cảnh ghim chồng nhau, chỉ clip cảnh đầu tải ngay, clip cảnh sau tải khi gần", async ({ page }) => {
    const clipRequests: string[] = [];
    page.on("request", (r) => {
      if (/\/media\/.+\.(mp4|webm)/.test(r.url())) clipRequests.push(r.url());
    });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/gioi-thieu");
    await expect(page.locator(".lp")).toHaveAttribute("data-fx", "");
    const pos = await page.evaluate(() => [...document.querySelectorAll(".lp-scenes > .sc")].map((e) => getComputedStyle(e).position));
    expect(pos.every((p) => p === "sticky")).toBe(true);
    // Chỉ clip cảnh đầu có mặt: một <video> với hai nguồn (WebM rồi MP4).
    const hero = page.locator("#mo-dau video");
    await expect(hero).toHaveCount(1);
    await expect(hero.locator("source")).toHaveCount(2);
    expect(await hero.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true);
    await expect(page.locator("main video")).toHaveCount(1);
    expect(clipRequests.every((u) => u.includes("chochin-dem"))).toBe(true);
    // Cuộn tới cảnh cuối: clip của nó được gắn.
    await page.evaluate(() => scrollTo(0, document.getElementById("muc-tieu")!.getBoundingClientRect().top + scrollY));
    await expect(page.locator("#muc-tieu video")).toHaveCount(1);
  });

  test("nút dừng chuyển động dừng clip và Ken Burns, bấm lại thì chạy tiếp", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/gioi-thieu");
    const pause = page.getByRole("button", { name: "Dừng chuyển động" });
    await expect(pause).toHaveAttribute("aria-pressed", "false");
    expect((await pause.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.evaluate(() => scrollTo(0, document.getElementById("noi")!.getBoundingClientRect().top + scrollY));
    const kb = () => page.evaluate(() => getComputedStyle(document.querySelector("#noi .sc-img")!).animationPlayState);
    expect(await kb()).toBe("running");
    await pause.click();
    const play = page.getByRole("button", { name: "Phát chuyển động" });
    await expect(play).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".lp")).toHaveAttribute("data-paused", "");
    expect(await kb()).toBe("paused");
    expect(await page.locator("main video").evaluateAll((vs) => vs.every((v) => (v as HTMLVideoElement).paused))).toBe(true);
    await play.click();
    expect(await kb()).toBe("running");
  });
});

for (const [label, viewport] of [
  ["375", { width: 375, height: 812 }],
  ["1280", { width: 1280, height: 800 }],
  ["1440", { width: 1440, height: 900 }],
  ["1920", { width: 1920, height: 1080 }],
] as const) {
  test(`${label}px: không tràn ngang, chữ Nhật không tràn khung${label === "375" || label === "1280" ? ", axe A/AA sạch" : ""}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/gioi-thieu");
    await expect(page.locator("h1")).toBeVisible();
    await scrollThrough(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    const clipped = await page.evaluate(
      () => [...document.querySelectorAll(".sc-ja")].filter((e) => e.scrollWidth > (e.parentElement as HTMLElement).clientWidth + 1).length,
    );
    expect(clipped).toBe(0);
    if (label === "375" || label === "1280") {
      const r = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
    }
  });
}

test("hiệu năng sơ bộ: LCP, poster cảnh đầu ưu tiên, dung lượng tải lần đầu (không tính clip)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/gioi-thieu", { waitUntil: "networkidle" });
  const perf = await page.evaluate(
    () =>
      new Promise<{ lcp: number; bytes: number; clips: string[] }>((resolve) => {
        let lcp = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) lcp = Math.max(lcp, e.startTime);
        }).observe({ type: "largest-contentful-paint", buffered: true });
        setTimeout(() => {
          const res = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
          const clips = res.filter((r) => /\.(mp4|webm)/.test(r.name));
          const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
          const bytes = res.filter((r) => !clips.includes(r)).reduce((s, r) => s + (r.transferSize || 0), nav?.transferSize || 0);
          resolve({ lcp, bytes, clips: clips.map((c) => c.name) });
        }, 500);
      }),
  );
  test.info().annotations.push({ type: "perf", description: `LCP ${Math.round(perf.lcp)}ms, tải ${Math.round(perf.bytes / 1024)} KB` });
  expect(perf.clips.every((c) => c.includes("chochin-dem"))).toBe(true); // clip khác chỉ tải khi gần khung nhìn
  expect(perf.lcp).toBeLessThan(2500);
  expect(perf.bytes).toBeLessThan(1_500_000);
  // Ảnh poster cảnh đầu được preload và không tải lười.
  await expect(page.locator('link[rel="preload"][as="image"][imagesrcset*="chochin-dem-poster"]')).toHaveCount(1);
  await expect(page.locator("#mo-dau img.sc-img")).not.toHaveAttribute("loading", "lazy");
});

test.describe("màn auth: nền cảnh toàn trang", () => {
  const coversViewport = (page: Page) =>
    page.locator(".bd").evaluate((e) => {
      const r = e.getBoundingClientRect();
      return { pos: getComputedStyle(e).position, x: r.x, y: r.y, w: r.width - innerWidth, h: r.height - innerHeight };
    });

  test("1280px: nền phủ kín, tranh vẽ hiện trước, clip chỉ nạp khi gần lượt; nút tạm dừng dừng clip và cánh hoa", async ({ page }) => {
    test.setTimeout(45_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/dang-nhap");
    const bd = page.locator(".bd");
    await expect(bd).toHaveAttribute("data-live", "");
    expect(await coversViewport(page)).toEqual({ pos: "fixed", x: 0, y: 0, w: 0, h: 0 });
    await expect(bd.locator(".bd-layer")).toHaveCount(4);
    await expect(bd.locator(".bd-layer").first()).toHaveAttribute("data-active", "");
    await expect(page.locator(".bd-caption")).toContainText("Minh họa");
    await expect(page.locator(".bd-caption")).toContainText("Núi Phú Sĩ");
    // Lúc mở trang: clip chưa có nguồn, chưa có poster.
    const vids = bd.locator("video");
    await expect(vids).toHaveCount(3);
    for (const v of await vids.all()) await expect(v).toHaveAttribute("preload", "none");
    await expect(bd.locator("video source")).toHaveCount(0);
    expect(await vids.first().evaluate((v: HTMLVideoElement) => v.muted)).toBe(true);
    await expect(bd.locator("canvas.bd-petals")).toHaveAttribute("data-running", "");
    // ~3 giây sau: clip của cảnh kế tiếp được gắn nguồn (WebM + MP4) và poster.
    await expect(vids.first().locator("source")).toHaveCount(2, { timeout: 6000 });
    await expect(vids.first()).toHaveAttribute("poster", /\/media\/.+\.webp$/);
    await expect(vids.nth(1).locator("source")).toHaveCount(0);
    // Đến lượt clip đầu: clip phát.
    await expect(bd.locator(".bd-layer").nth(1)).toHaveAttribute("data-active", "", { timeout: 12_000 });
    await expect(page.locator(".bd-caption")).toContainText("Fujisan");
    await expect.poll(() => vids.first().evaluate((v: HTMLVideoElement) => !v.paused), { timeout: 5000 }).toBe(true);

    const pause = page.getByRole("button", { name: "Tạm dừng nền chuyển động" });
    await expect(pause).toHaveAttribute("aria-pressed", "false");
    expect((await pause.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    await expect(pause).not.toContainText("Dừng");
    await pause.click();
    const play = page.getByRole("button", { name: "Phát nền chuyển động" });
    await expect(play).toHaveAttribute("aria-pressed", "true");
    await expect(bd).toHaveAttribute("data-paused", "");
    expect(await vids.first().evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await expect(bd.locator("canvas.bd-petals")).not.toHaveAttribute("data-running", "");
    expect(await page.locator(".bd-cloud-mid").evaluate((e) => getComputedStyle(e).animationPlayState)).toBe("paused");
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });

  test("1280px: tạm dừng cũng dừng cánh hoa và mây ở cảnh vẽ", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/dang-ky");
    await expect(page.locator(".bd")).toHaveAttribute("data-live", "");
    await page.getByRole("button", { name: "Tạm dừng nền chuyển động" }).click();
    await expect(page.locator("canvas.bd-petals")).not.toHaveAttribute("data-running", "");
    expect(await page.locator(".bd-cloud-far").evaluate((e) => getComputedStyle(e).animationPlayState)).toBe("paused");
    await page.getByRole("button", { name: "Phát nền chuyển động" }).click();
    await expect(page.locator("canvas.bd-petals")).toHaveAttribute("data-running", "");
  });

  test("375px: nền phủ kín, chỉ tranh vẽ (không clip, không tải mp4/webm), thẻ form gần full ngang", async ({ page }) => {
    const media: string[] = [];
    page.on("request", (r) => {
      if (/\.(mp4|webm)(\?|$)/.test(r.url())) media.push(r.url());
    });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/dang-ky");
    await expect(page.locator(".bd")).toHaveAttribute("data-live", "");
    expect(await coversViewport(page)).toEqual({ pos: "fixed", x: 0, y: 0, w: 0, h: 0 });
    await expect(page.locator(".bd video")).toHaveCount(0);
    await expect(page.locator(".bd .bd-layer")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Tạm dừng nền chuyển động" })).toBeVisible();
    const card = (await page.locator(".auth-card").boundingBox())!;
    expect(card.width).toBeGreaterThanOrEqual(355);
    expect(card.y).toBeGreaterThan(250); // nửa trên để lộ cảnh
    await expect(page.getByRole("heading", { level: 1, name: "Đăng ký" })).toBeVisible();
    await page.waitForTimeout(1500);
    expect(media).toEqual([]);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });

  for (const [w, h] of [
    [1280, 800],
    [1440, 900],
  ] as const) {
    test(`${w}px: thẻ form lệch phải, không tràn ngang ở /dang-nhap và /dang-ky`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      for (const path of ["/dang-nhap", "/dang-ky"]) {
        await page.goto(path);
        const card = (await page.locator(".auth-card").boundingBox())!;
        expect(card.width).toBeLessThanOrEqual(440);
        expect(card.x).toBeGreaterThan(w / 2);
        expect(await overflow(page)).toBeLessThanOrEqual(0);
      }
    });
  }

  test("reduced-motion: tranh tĩnh, không clip, không canvas, không crossfade, không nút", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.goto("/dang-nhap");
    await expect(page.getByRole("heading", { level: 1, name: "Đăng nhập" })).toBeVisible();
    await page.waitForTimeout(800);
    const bd = page.locator(".bd");
    await expect(bd).not.toHaveAttribute("data-live", "");
    await expect(bd.locator(".bd-layer")).toHaveCount(1);
    await expect(bd.locator("svg.bd-art-svg")).toHaveCount(1);
    await expect(bd.locator("video")).toHaveCount(0);
    await expect(bd.locator("canvas")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /nền chuyển động/ })).toHaveCount(0);
    expect(await page.locator(".bd-cloud-mid").evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
    await ctx.close();
  });

  test("tắt JS: tranh có sẵn trong HTML, tiêu đề và chú thích đọc được", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.goto("/dang-nhap");
    await expect(page.getByRole("heading", { level: 1, name: "Đăng nhập" })).toBeVisible();
    await expect(page.locator(".bd svg.bd-art-svg")).toBeVisible();
    await expect(page.locator(".bd video, .bd canvas")).toHaveCount(0);
    await expect(page.locator(".bd-caption")).toContainText("Núi Phú Sĩ");
    // Form đăng nhập nằm trong Suspense (đọc tham số URL) nên cần JS, như trước thay đổi này.
    await ctx.close();
  });
});
