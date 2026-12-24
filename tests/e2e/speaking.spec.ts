import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { expireSessionKeepingShell, loginAndWaitHome, mockLoggedInBackend } from "./helpers";
import { fakeAudio, playedClips, routeManifest } from "./clips";

const USER_ID = "00000000-0000-4000-8000-000000000001";
const line = (speaker: string, ja: string, ruby: string, vi: string) => ({ speaker, ja, ruby, vi });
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
  scene_vi: "Minh mua đồ.",
  speakers: SPEAKERS,
  paragraphs: [
    [
      line("a", "いらっしゃいませ。", "いらっしゃいませ。", "Xin mời quý khách."),
      line("b", "パンをください。", "パンをください。", "Cho tôi cái bánh mì."),
    ],
    [line("a", "百円です。", "百円[ひゃくえん]です。", "Một trăm yên ạ.")],
  ],
  glossary: [],
  questions: [],
});
const ROWS = [
  listening("nghe-n5-b", "N5", 2, "Bài nghe B"),
  listening("nghe-n5-a", "N5", 1, "Bài nghe A"),
  listening("nghe-n4-a", "N4", 1, "Bài nghe N4"),
  { ...listening("n5-doc", "N5", 1, "Bài đọc A"), kind: "reading", speakers: [] },
];

async function mockSpeaking(page: Page) {
  await mockLoggedInBackend(page);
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
  await page.route("**/rest/v1/reading_attempts**", (r) => r.fulfill({ json: [] }));
}

interface Spoken {
  text: string;
  pitch: number;
  rate: number;
}
interface Win {
  __spoken: Spoken[];
  __played: number;
  __stopped: number;
  __gum: number;
}

async function fakeSpeech(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Win;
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
          w.__spoken.push({ text: u.text, pitch: u.pitch, rate: u.rate });
          Promise.resolve().then(() => u.onend?.());
        },
        cancel: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      },
    });
  });
}

/** Micro và MediaRecorder giả; `mode` quyết định getUserMedia thành công, bị từ chối hay MediaRecorder không có. */
async function fakeMedia(page: Page, mode: "ok" | "denied" | "nomr" = "ok") {
  await page.addInitScript((mode) => {
    const w = window as unknown as Win;
    w.__played = 0;
    w.__stopped = 0;
    w.__gum = 0;
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => {
          w.__gum++;
          if (mode === "denied") throw new DOMException("denied", "NotAllowedError");
          return { getTracks: () => [{ stop: () => void w.__stopped++ }] };
        },
      },
    });
    if (mode === "nomr") {
      Object.defineProperty(window, "MediaRecorder", { configurable: true, value: undefined });
    } else {
      class FakeMR {
        static isTypeSupported = () => true;
        state = "inactive";
        mimeType: string;
        ondataavailable?: (e: { data: Blob }) => void;
        onstop?: () => void;
        onerror?: () => void;
        constructor(_s: unknown, o?: { mimeType?: string }) {
          this.mimeType = o?.mimeType ?? "audio/webm";
        }
        start() {
          this.state = "recording";
        }
        stop() {
          if (this.state === "inactive") return;
          this.state = "inactive";
          Promise.resolve().then(() => {
            this.ondataavailable?.({ data: new Blob(["fake-audio-bytes"], { type: "audio/webm" }) });
            this.onstop?.();
          });
        }
      }
      Object.defineProperty(window, "MediaRecorder", { configurable: true, value: FakeMR });
    }
    // Phát bản ghi giả: không giải mã được, nên giả lập play + kết thúc.
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      w.__played++;
      setTimeout(() => this.onended?.(new Event("ended")), 30);
      return Promise.resolve();
    };
  }, mode);
}

const spoken = (page: Page) => page.evaluate(() => (window as unknown as Win).__spoken);
const win = <K extends keyof Win>(page: Page, k: K) => page.evaluate((k) => (window as unknown as Win)[k], k);
const recCount = (page: Page, userId = USER_ID) =>
  page.evaluate(async (userId) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("nihongo");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    if (!db.objectStoreNames.contains("recordings")) {
      db.close();
      return -1;
    }
    const n = await new Promise<number>((res) => {
      const q = db.transaction("recordings").objectStore("recordings").index("userId").count(userId);
      q.onsuccess = () => res(q.result);
    });
    db.close();
    return n;
  }, userId);

const axe = async (page: Page) => {
  await page.waitForTimeout(700);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function openLine(page: Page, id = "nghe-n5-a") {
  await mockSpeaking(page);
  await loginAndWaitHome(page);
  await page.goto(`/noi/${id}`);
  await expect(page.getByTestId("line-meta")).toContainText("Câu 1/3");
}

const record = async (page: Page) => {
  await page.getByRole("button", { name: "Ghi", exact: true }).click();
  await expect(page.getByTestId("rec-indicator")).toBeVisible();
  await page.getByRole("button", { name: "Dừng", exact: true }).click();
  await expect(page.getByRole("button", { name: "Nghe lại" })).toBeVisible();
};

for (const [w, h] of [
  [1280, 800],
  [375, 812],
] as const) {
  test(`/noi ${w}px: danh sách theo tab, khối Kaiwa có link, axe sạch, không tràn ngang`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await mockSpeaking(page);
    await loginAndWaitHome(page);
    await page.goto("/noi");
    await expect(page.getByRole("heading", { name: "Luyện nói", level: 1 })).toBeVisible();
    const items = page.getByRole("tabpanel").getByRole("listitem");
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toContainText("Bài nghe A");
    await expect(items.nth(1)).toContainText("Bài nghe B");
    await expect(page.getByText("Bài đọc A")).toHaveCount(0);
    const kaiwa = page.getByRole("main").getByRole("link", { name: /^Kaiwa/ });
    await expect(kaiwa).toHaveAttribute("href", "/kaiwa");
    expect((await items.nth(0).getByRole("link").boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await axe(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.getByRole("tab", { name: "N4" }).click();
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText("Bài nghe N4");
  });

  test(`/noi/[id] ${w}px đang ghi và đã có bản ghi: axe sạch, không tràn ngang`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await fakeSpeech(page);
    await fakeMedia(page);
    await openLine(page);
    await page.getByRole("button", { name: "Ghi", exact: true }).click();
    await expect(page.getByTestId("rec-indicator")).toBeVisible();
    await axe(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Dừng", exact: true }).click();
    await expect(page.getByRole("button", { name: "Nghe lại" })).toBeVisible();
    await axe(page);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    for (const name of ["Ghi lại", "Nghe lại", "So sánh", "Xóa bản ghi", "Nghe mẫu"]) {
      expect((await page.getByRole("button", { name }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });
}

test("thanh bên có mục Nói sau Nghe và đang chọn ở /noi", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockSpeaking(page);
  await loginAndWaitHome(page);
  await page.goto("/noi");
  const nav = page.getByRole("navigation", { name: "Điều hướng chính" }).first();
  const labels = await nav.getByRole("link").allTextContents();
  const at = (n: string) => labels.findIndex((l) => l.trim().endsWith(n));
  expect(at("Nói")).toBeGreaterThan(-1);
  expect(at("Nói")).toBe(at("Nghe") + 1);
  await expect(page.getByRole("link", { name: "Nói", exact: true })).toHaveAttribute("aria-current", "page");
});

test("trang chính có ô Luyện nói dẫn tới /noi", async ({ page }) => {
  await mockSpeaking(page);
  await page.route("**/rest/v1/rpc/get_dashboard", (r) =>
    r.fulfill({
      json: { due_count: 5, new_done_today: 0, new_per_day: 10, review_limit: 100, streak: 0, total_days: 0, xp_total: 0, xp_today: 0, median_seconds_7d: null, exam_date: null, studied_today: false },
    }),
  );
  await loginAndWaitHome(page);
  await page.getByRole("main").getByRole("link", { name: /^Nói/ }).click();
  await expect(page).toHaveURL(/\/noi$/);
});

test("nghe mẫu: đọc cách đọc kana, pitch theo người nói, tốc độ chậm", async ({ page }) => {
  await fakeSpeech(page);
  await fakeMedia(page);
  await openLine(page);
  await page.getByRole("button", { name: "Nghe mẫu" }).click();
  await page.getByRole("button", { name: "Câu sau" }).click();
  await expect(page.getByTestId("line-meta")).toContainText("Câu 2/3");
  await page.getByRole("button", { name: "Nghe mẫu" }).click();
  await page.getByRole("button", { name: "Câu sau" }).click();
  await page.getByRole("button", { name: /Chậm/ }).click();
  await page.getByRole("button", { name: "Nghe mẫu" }).click();
  await expect.poll(() => spoken(page).then((s) => s.length)).toBe(3);
  const s = await spoken(page);
  expect(s[0]).toMatchObject({ text: "いらっしゃいませ。", pitch: 1.0, rate: 0.95 });
  expect(s[1]).toMatchObject({ text: "パンをください。", pitch: 1.3 });
  expect(s[2]).toMatchObject({ text: "ひゃくえんです。", pitch: 1.0, rate: 0.75 });
  await expect(page.getByRole("button", { name: "Câu sau" })).toBeDisabled();
});

test("ghi, dừng, nghe lại, so sánh; còn sau khi tải lại; xóa bản ghi; câu đã luyện nhớ cục bộ", async ({ page }) => {
  await fakeSpeech(page);
  await fakeMedia(page);
  await openLine(page);
  await expect(page.getByText("Chỉ lưu trên máy này")).toBeVisible();
  expect(await win(page, "__gum")).toBe(0); // chưa xin micro khi chưa bấm
  await record(page);
  expect(await win(page, "__gum")).toBe(1);
  expect(await win(page, "__stopped")).toBe(1); // nhả micro sau khi ghi
  expect(await recCount(page)).toBe(1);
  await expect(page.getByRole("button", { name: "Đã luyện câu này" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đánh dấu đã luyện" })).toHaveCount(0);

  await page.getByRole("button", { name: "Nghe lại" }).click();
  await expect.poll(() => win(page, "__played")).toBe(1);

  await page.getByRole("button", { name: "So sánh" }).click();
  await expect.poll(() => win(page, "__played")).toBe(2);
  expect((await spoken(page)).at(-1)?.text).toBe("いらっしゃいませ。");

  await page.reload();
  await expect(page.getByTestId("line-meta")).toContainText("Câu 1/3");
  await expect(page.getByRole("button", { name: "Nghe lại" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Câu 1, đã luyện" })).toBeVisible();

  // Danh sách /noi hiện số câu đã luyện.
  await page.goto("/noi");
  await expect(page.getByRole("tabpanel").getByRole("listitem").first()).toContainText("Đã luyện 1 câu");

  await page.goBack();
  await expect(page.getByRole("button", { name: "Nghe lại" })).toBeVisible();
  await page.getByRole("button", { name: "Xóa bản ghi" }).click();
  await expect(page.getByRole("button", { name: "Nghe lại" })).toHaveCount(0);
  expect(await recCount(page)).toBe(0);
});

test("token hết hạn và không làm mới được: bản ghi và dấu đã luyện gắn userId từ AuthGuard, còn sau khi tải lại", async ({ page }) => {
  test.setTimeout(120_000);
  await fakeSpeech(page);
  await fakeMedia(page);
  await mockSpeaking(page);
  await loginAndWaitHome(page);
  await expireSessionKeepingShell(page, ["/noi", "/noi/nghe-n5-a"]);

  await page.goto("/noi/nghe-n5-a");
  await expect(page.getByTestId("line-meta")).toContainText("Câu 1/3", { timeout: 30_000 });
  await expect(page).toHaveURL(/\/noi\/nghe-n5-a$/);
  await record(page);

  // Bản ghi nằm dưới đúng USER_ID (trước đây getSession trả null nên không lưu được).
  await expect.poll(() => recCount(page)).toBe(1);
  await expect(page.getByRole("button", { name: "Đã luyện câu này" })).toBeVisible();
  const practiced = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("nihongo:noi-practiced:")));
  expect(practiced).toEqual([`nihongo:noi-practiced:${USER_ID}:nghe-n5-a`]);

  // Tải lại (vẫn hết hạn): bản ghi và dấu đã luyện hiện lại.
  await page.reload();
  await expect(page.getByTestId("line-meta")).toContainText("Câu 1/3", { timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Nghe lại" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Câu 1, đã luyện" })).toBeVisible();
  expect(await recCount(page)).toBe(1);
});

test("tự dừng ở 20 giây và lưu bản ghi", async ({ page }) => {
  await fakeSpeech(page);
  await fakeMedia(page);
  await openLine(page);
  await page.clock.install();
  await page.getByRole("button", { name: "Ghi", exact: true }).click();
  await expect(page.getByTestId("rec-indicator")).toBeVisible();
  await page.clock.fastForward(20_500);
  await expect(page.getByRole("button", { name: "Nghe lại" })).toBeVisible();
  await expect(page.getByText("Đã tự dừng khi đủ 20 giây.")).toBeVisible();
  await expect(page.getByTestId("rec-indicator")).toHaveCount(0);
  expect(await recCount(page)).toBe(1);
});

test("từ chối quyền micro: báo rõ, nghe mẫu vẫn dùng được", async ({ page }) => {
  await fakeSpeech(page);
  await fakeMedia(page, "denied");
  await openLine(page);
  await page.getByRole("button", { name: "Ghi", exact: true }).click();
  await expect(page.getByText(/Chưa có quyền dùng micro/)).toBeVisible();
  await page.getByRole("button", { name: "Nghe mẫu" }).click();
  await expect.poll(() => spoken(page).then((s) => s.length)).toBe(1);
  expect(await recCount(page)).toBe(0);
});

test("trình duyệt không hỗ trợ MediaRecorder: thông báo, nghe mẫu vẫn dùng được", async ({ page }) => {
  await fakeSpeech(page);
  await fakeMedia(page, "nomr");
  await openLine(page);
  await expect(page.getByText(/chưa hỗ trợ ghi âm/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Ghi", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Nghe mẫu" }).click();
  await expect.poll(() => spoken(page).then((s) => s.length)).toBe(1);
});

test("Cài đặt: đếm bản ghi và xóa mọi bản ghi về 0", async ({ page }) => {
  await fakeSpeech(page);
  await fakeMedia(page);
  await openLine(page);
  await record(page);
  await page.getByRole("button", { name: "Câu sau" }).click();
  await record(page);
  expect(await recCount(page)).toBe(2);

  await page.goto("/cai-dat");
  await expect(page.getByTestId("rec-count")).toContainText("Đang lưu 2 bản ghi âm");
  await page.getByRole("button", { name: "Xóa mọi bản ghi âm trên máy này" }).click();
  await page.getByRole("button", { name: "Xóa hết" }).click();
  await expect(page.getByTestId("rec-count")).toContainText("Đang lưu 0 bản ghi âm");
  expect(await recCount(page)).toBe(0);
});

test("đăng xuất xóa bản ghi trên máy", async ({ page }) => {
  await fakeSpeech(page);
  await fakeMedia(page);
  await openLine(page);
  await record(page);
  expect(await recCount(page)).toBe(1);
  await page.goto("/cai-dat");
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/dang-nhap/);
  // DB không bị xóa hẳn (máy dùng chung): chỉ bản ghi của người này mất.
  expect(await recCount(page)).toBe(0);
});

test("nâng cấp DB v1 lên v2 giữ nguyên dữ liệu outbox cũ", async ({ page }) => {
  await mockSpeaking(page);
  await page.goto("/gioi-thieu");
  await page.evaluate(async () => {
    await new Promise<void>((res) => {
      const d = indexedDB.deleteDatabase("nihongo");
      d.onsuccess = d.onerror = d.onblocked = () => res();
    });
    await new Promise<void>((res, rej) => {
      const r = indexedDB.open("nihongo", 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        db.createObjectStore("outbox", { keyPath: "review_id" }).createIndex("userId", "userId");
        db.createObjectStore("session", { keyPath: "userId" });
      };
      r.onsuccess = () => {
        const db = r.result;
        const tx = db.transaction("outbox", "readwrite");
        // userId khác người đăng nhập nên app không đụng tới lượt này.
        tx.objectStore("outbox").put({ review_id: "old-1", userId: "someone-else", card_id: "c1" });
        tx.oncomplete = () => {
          db.close();
          res();
        };
        tx.onerror = () => rej(tx.error);
      };
      r.onerror = () => rej(r.error);
    });
  });
  await loginAndWaitHome(page);
  await page.goto("/noi/nghe-n5-a");
  await expect(page.getByTestId("line-meta")).toBeVisible();
  // Mở app đã nâng cấp DB: ghi/đếm bản ghi chạy được và outbox cũ còn nguyên.
  await expect.poll(() => recCount(page)).toBe(0);
  const info = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("nihongo");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const stores = [...db.objectStoreNames].sort();
    const row = await new Promise<unknown>((res) => {
      const q = db.transaction("outbox").objectStore("outbox").get("old-1");
      q.onsuccess = () => res(q.result);
    });
    const version = db.version;
    db.close();
    return { stores, row, version };
  });
  expect(info.version).toBe(2);
  expect(info.stores).toEqual(["outbox", "recordings", "session"]);
  expect(info.row).toMatchObject({ review_id: "old-1", userId: "someone-else" });
});

test("nghe mẫu bằng file giọng nhân vật: đúng file của câu, tốc độ Chậm, credit; không dùng giọng máy", async ({ page }) => {
  await fakeSpeech(page);
  await fakeMedia(page);
  await fakeAudio(page);
  await routeManifest(page, { "nghe-n5-a": { speakers: ["a", "b"], texts: ["いらっしゃいませ。", "パンをください。", "ひゃくえんです。"] } });
  await openLine(page);
  await expect(page.getByTestId("voice-credit")).toHaveText("Giọng: VOICEVOX:春日部つむぎ · VOICEVOX:玄野武宏");
  await page.getByRole("button", { name: "Câu sau" }).click();
  await page.getByRole("button", { name: /Chậm/ }).click();
  await page.getByRole("button", { name: "Nghe mẫu" }).click();
  await expect.poll(async () => (await playedClips(page)).length).toBe(1);
  expect((await playedClips(page))[0]).toEqual({ src: "/audio/vv/a/nghe-n5-a/1.mp3", rate: 0.75, preservesPitch: true });
  expect(await spoken(page)).toEqual([]);
});
