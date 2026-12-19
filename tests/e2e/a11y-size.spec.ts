import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { loginAndWaitHome, loginAndWaitOnboarding, mockLoggedInBackend, beginReview } from "./helpers";

/**
 * Rà NFR-07 (chữ thân 16px, chữ phụ >= 14px) và NFR-08 (vùng bấm >= 44x44) trên mọi màn, ở 375x812 và 1280x800.
 * Dữ liệu giả lấy theo cách các spec learning/reading/grammar/listening/kaiwa/speaking/quiz/mock-test dựng.
 *
 * Ghi toàn bộ kết quả ra JSON khi đặt SIZE_AUDIT_JSON=<đường dẫn file>; mặc định không ghi gì.
 *
 * Ngoại lệ (không tính là vi phạm, nhưng được ghi trong JSON ở `exempt` kèm lý do):
 *  - vùng bấm, WCAG 2.5.8 "Inline" / 2.5.5: liên kết inline nằm giữa câu chữ (display:inline, khối cha còn chữ khác);
 *  - vùng bấm, WCAG 2.5.8 "Essential/Equivalent": phần tử bị ẩn (checkVisibility sai), disabled, kích thước 0 hoặc <= 1px
 *    (sr-only), hoặc nằm hẳn ngoài khung nhìn phía âm (skip link khi chưa focus);
 *  - cỡ chữ: `rt` (furigana là chú thích theo chữ gốc), chữ trong SVG minh họa, aria-hidden, sr-only, phần tử ẩn.
 * checkbox/radio: đo hộp của <label> (vùng bấm thực), không đo ô tròn bên trong.
 */

const AUDIT_FILE = process.env.SIZE_AUDIT_JSON;
// Ngưỡng mặc định theo NFR; biến môi trường chỉ để kiểm chứng bộ đo có bắt được vi phạm (vd. 60 / 20).
const MIN_TAP = Number(process.env.SIZE_AUDIT_MIN_TAP ?? 44);
const MIN_FONT = Number(process.env.SIZE_AUDIT_MIN_FONT ?? 14);

// ---------- dữ liệu giả (theo các spec hiện có) ----------

const queue = JSON.parse(readFileSync("tests/fixtures/queue-sample.json", "utf8")) as {
  due: unknown[];
  new_done_today: number;
  new_candidates: { card: { kind: string }; details?: object }[];
};
const dashboard = {
  due_count: 24, new_done_today: 6, new_per_day: 10, review_limit: 100, streak: 6, total_days: 19,
  xp_total: 1234, xp_today: 33, median_seconds_7d: null, exam_date: null, studied_today: true, level: "N4",
  study_days_35: [0, 1, 2, 3, 5, 8, 13, 20, 27, 34].map((n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)).reverse(),
};

const kanaRows = [
  ["hira", "あ", "a", "basic"], ["hira", "か", "ka", "basic"], ["hira", "が", "ga", "dakuten"],
  ["hira", "きゃ", "kya", "yoon"], ["kata", "ア", "a", "basic"],
].map(([script, kana, romaji, grp], i) => ({ id: `kana:${script}:${romaji}`, sort_order: i, kana_details: { script, kana, romaji, grp } }));

const VOCAB = Array.from({ length: 30 }, (_, i) => ({
  id: `vocab:${i}`, word: i < 16 ? ["日本", "学生", "先生", "友達", "電話", "会社", "図書館", "天気", "毎日", "今日", "来年", "病院", "駅前", "食堂", "新聞", "果物"][i] : `ことば${i}`,
  reading: `よみ${i}`, meaning: `nghĩa ${i}`,
}));
const KANJI = Array.from({ length: 8 }, (_, i) => ({ id: `kanji:${i}`, kanji: `漢${i}`, han: `âm${i}`, meaning: `ý ${i}` }));

const point = (id: string, sort: number, level: string) => ({
  point_id: id, level, sort, title: `〜です ${id}`, pattern: "N1 は N2 です", meaning_vi: `Nghĩa của ${id}`,
  explanation: [{ heading: "Cách dùng", body: "Dùng để nói A là B." }, { body: "Thêm một đoạn giải thích." }],
  notes: ["Trợ từ は đọc là wa."],
  examples: [
    { ja: "私は学生です。", ruby: "私[わたし]は学生[がくせい]です。", vi: "Tôi là sinh viên." },
    { ja: "これはペンです。", ruby: "これはペンです。", vi: "Đây là cái bút." },
  ],
  exercises: [
    { type: "cloze", prompt_ja: "私＿＿学生です。", answer: "は", choices: ["は", "が", "を", "に"], vi: "Tôi là sinh viên." },
    { type: "cloze", prompt_ja: "これ＿＿本です。", answer: "は", choices: ["を", "は", "で", "と"], vi: "Đây là quyển sách." },
  ],
  card_id: `grammar:${id}`, cards: { published: true },
});
const GRAMMAR = [point("wa-desu", 1, "N5"), point("no-possessive", 2, "N5"), point("ka-question", 3, "N5"), point("n4-a", 1, "N4")];

const line = (speaker: string, ja: string, ruby: string, vi: string) => ({ speaker, ja, ruby, vi });
const question = (n: number) => ({
  prompt_ja: `しつもん${n}`, prompt_ruby: `しつもん${n}`, prompt_vi: `Câu hỏi ${n}?`,
  choices: ["ベトナム", "にほん", "ちゅうごく", "かんこく"], choices_vi: ["Việt Nam", "Nhật Bản", "Trung Quốc", "Hàn Quốc"],
  answer: n % 4, explain_vi: `Giải thích câu ${n}.`,
});
const SPEAKERS = [{ id: "a", name: "てんいん", name_vi: "Nhân viên" }, { id: "b", name: "ミン", name_vi: "Minh" }];
const passage = (id: string, kind: "reading" | "listening", level: string, sort: number) => ({
  id, kind, level, sort, title: `Bài ${id}`, title_ja: "コンビニで", title_ruby: "コンビニで", topic: "mua sắm",
  scene_vi: kind === "listening" ? "Minh mua đồ ở cửa hàng tiện lợi gần nhà." : null,
  speakers: kind === "listening" ? SPEAKERS : [],
  paragraphs: kind === "listening"
    ? [[line("a", "いらっしゃいませ。", "いらっしゃいませ。", "Xin mời quý khách."), line("b", "パンをください。", "パンをください。", "Cho tôi cái bánh mì.")], [line("a", "百円です。", "百円[ひゃくえん]です。", "Một trăm yên ạ.")]]
    : [[line("", "私は学生です。", "私[わたし]は学生[がくせい]です。", "Tôi là sinh viên."), line("", "ベトナムから来ました。", "ベトナムから来[き]ました。", "Tôi đến từ Việt Nam.")], [line("", "どうぞよろしく。", "どうぞよろしく。", "Rất mong được giúp đỡ.")]],
  glossary: [{ word: "学生", reading: "がくせい", vi: "sinh viên" }, { word: "来る", reading: "くる", vi: "đến" }, { word: "名前", reading: "なまえ", vi: "tên" }],
  questions: [question(1), question(2), question(3)],
});
const PASSAGES = [
  passage("doc-a", "reading", "N5", 1), passage("doc-b", "reading", "N5", 2), passage("doc-c", "reading", "N5", 3),
  passage("nghe-a", "listening", "N5", 1), passage("nghe-b", "listening", "N5", 2), passage("nghe-c", "listening", "N5", 3),
  passage("doc-n4", "reading", "N4", 1), passage("nghe-n4", "listening", "N4", 1),
];

const opt = (ja: string, correct: boolean, fb: string) => ({ ja, ruby: ja, vi: `Dịch: ${ja}`, correct, feedback_vi: fb });
const kaiwa = (id: string, level: string, sort: number) => ({
  id, level, sort, title: `Kịch bản ${id}`, title_ja: "コンビニで", title_ruby: "コンビニで",
  scene_vi: "Bạn mua đồ uống ở cửa hàng tiện lợi.", role_vi: "Bạn là khách hàng.",
  speakers: [{ id: "p", name: "てんいん", name_vi: "Nhân viên" }, { id: "u", name: "あなた", name_vi: "Bạn" }],
  turns: [
    { speaker: "p", ja: "いらっしゃいませ。", ruby: "いらっしゃいませ。", vi: "Xin mời quý khách." },
    { speaker: "u", options: [opt("このお茶をください。", true, "Đúng: N を ください."), opt("このお茶はください。", false, "Sai trợ từ."), opt("このお茶をいます。", false, "います dùng cho người.")] },
    { speaker: "p", ja: "ひゃくえんです。", ruby: "ひゃくえんです。", vi: "Một trăm yên ạ." },
    { speaker: "u", options: [opt("はい、どうぞ。", true, "Đúng."), opt("いいえ、ありがとう。", false, "Lạc ngữ cảnh."), opt("さようなら。", false, "Quá sớm.")] },
  ],
});
const KAIWA = [kaiwa("kaiwa-a", "N5", 1), kaiwa("kaiwa-b", "N5", 2), kaiwa("kaiwa-n4", "N4", 1)];

/** Phản hồi PostgREST cho bảng có truy vấn lọc id/level/kind, hỗ trợ `single` (vnd.pgrst.object). */
function table(rows: { id?: string; point_id?: string; level: string; sort: number; kind?: string }[], idKey: "id" | "point_id", listOmit: string[]) {
  return (r: import("@playwright/test").Route) => {
    const url = new URL(r.request().url());
    const id = url.searchParams.get(idKey);
    const lv = url.searchParams.get("level");
    const kind = url.searchParams.get("kind");
    let out = rows.slice();
    if (id) out = out.filter((x) => `eq.${x[idKey]}` === id);
    if (lv) out = out.filter((x) => `eq.${x.level}` === lv);
    if (kind) out = out.filter((x) => `eq.${x.kind}` === kind);
    out.sort((a, b) => a.sort - b.sort);
    const single = (r.request().headers()["accept"] ?? "").includes("vnd.pgrst.object");
    if (single) {
      return out[0]
        ? r.fulfill({ contentType: "application/vnd.pgrst.object+json", json: out[0] })
        : r.fulfill({ status: 406, contentType: "application/json", json: { code: "PGRST116", message: "0 rows" } });
    }
    const select = url.searchParams.get("select") ?? "";
    const isList = !select.includes(listOmit[0]);
    if (isList) {
      return r.fulfill({
        json: out.map((x) => Object.fromEntries(Object.entries(x).filter(([k]) => !listOmit.includes(k)))),
      });
    }
    return r.fulfill({ json: out });
  };
}

async function mockData(page: Page, opts: { learned?: boolean } = {}) {
  const learned = opts.learned ?? true;
  await page.route("**/rest/v1/rpc/get_dashboard", (r) => r.fulfill({ json: dashboard }));
  await page.route("**/rest/v1/rpc/get_today_queue", (r) => r.fulfill({ json: queue }));
  await page.route("**/rest/v1/rpc/submit_reviews", (r) => {
    const body = JSON.parse(r.request().postData() ?? "{}") as { p_reviews: { review_id: string }[] };
    return r.fulfill({ json: body.p_reviews.map((x) => ({ review_id: x.review_id, status: "accepted" })) });
  });
  await page.route("**/rest/v1/rpc/submit_quiz", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify("accepted") }));
  await page.route("**/rest/v1/rpc/submit_reading", (r) => r.fulfill({ json: { status: "accepted", correct: 2, total: 3 } }));
  await page.route("**/rest/v1/card_states**", (r) =>
    r.fulfill({ json: learned ? [...VOCAB.slice(0, 8), ...KANJI.slice(0, 4)].map((x) => ({ card_id: x.id })) : [] }),
  );
  await page.route("**/rest/v1/cards**", (r) =>
    r.fulfill({
      json: r.request().url().includes("kana_details")
        ? kanaRows
        : [...VOCAB.map((v) => ({ id: v.id, kind: "vocab", level: "N5" })), ...KANJI.map((k) => ({ id: k.id, kind: "kanji", level: "N5" })), { id: "kana:hira:a", kind: "kana", level: "N5" }],
    }),
  );
  await page.route("**/rest/v1/vocab_details**", (r) =>
    r.fulfill({ json: VOCAB.map((v) => ({ card_id: v.id, word: v.word, reading: v.reading, meaning_vi: v.meaning })) }),
  );
  await page.route("**/rest/v1/kanji_details**", (r) =>
    r.fulfill({ json: KANJI.map((k) => ({ card_id: k.id, kanji: k.kanji, han_viet_main: k.han, meaning_vi: k.meaning })) }),
  );
  await page.route("**/rest/v1/grammar_details**", table(GRAMMAR as never, "point_id", ["explanation", "examples", "notes"]));
  await page.route("**/rest/v1/reading_passages**", table(PASSAGES, "id", ["paragraphs", "questions", "glossary", "scene_vi"]));
  await page.route("**/rest/v1/kaiwa_scripts**", table(KAIWA, "id", ["turns", "speakers"]));
  await page.route("**/rest/v1/review_logs**", (r) => r.fulfill({ json: [{ study_date: "2026-11-25", review_id: "r1" }] }));
  await page.route("**/rest/v1/quiz_attempts**", (r) => r.fulfill({ json: [{ study_date: "2026-11-25", correct: 7, finished_at: "2026-11-25T09:00:00Z" }] }));
  await page.route("**/rest/v1/reading_attempts**", (r) =>
    r.fulfill({ json: [{ passage_id: "doc-a", study_date: "2026-11-20", correct: 2, total: 3 }, { passage_id: "nghe-a", study_date: "2026-11-25", correct: 1, total: 3 }] }),
  );
}

// ---------- đo trong trang ----------

interface Violation {
  route: string;
  viewport: string;
  kind: "tap-target" | "font-size" | "body-font";
  selector: string;
  text: string;
  detail: string;
}
interface Exempt { route: string; viewport: string; kind: string; reason: string; selector: string; text: string }
interface Measured { minTap: string; minFont: number; violations: Omit<Violation, "route" | "viewport">[]; exempt: Omit<Exempt, "route" | "viewport">[]; info: string[]; tapChecked: number; textChecked: number }

/** Hàm chạy trong trang. Không dùng biến ngoài. */
function measureInPage([minTap, minFont]: [number, number]): Measured {
  const out: Measured = { minTap: "", minFont: 999, violations: [], exempt: [], info: [], tapChecked: 0, textChecked: 0 };
  const short = (s: string, n = 40) => s.replace(/\s+/g, " ").trim().slice(0, n);
  const sel = (el: Element) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += "#" + el.id;
    const cls = Array.from(el.classList).slice(0, 3).join(".");
    if (cls) s += "." + cls;
    const p = el.parentElement;
    if (p) s = p.tagName.toLowerCase() + (p.classList[0] ? "." + p.classList[0] : "") + " > " + s;
    return s.slice(0, 140);
  };
  const visible = (el: Element) =>
    (el as HTMLElement).checkVisibility({ checkOpacity: true, checkVisibilityCSS: true } as never) !== false;
  const label = (el: Element) =>
    short((el.getAttribute("aria-label") ?? el.textContent ?? (el as HTMLInputElement).value ?? "") || el.getAttribute("href") || "");

  // ---- vùng bấm ----
  const CLICK = 'a[href], button, [role="button"], [role="link"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [role="menuitem"], input:not([type="hidden"]), select, textarea, summary';
  const seen = new Set<Element>();
  for (const el of Array.from(document.querySelectorAll(CLICK))) {
    let target: Element = el;
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
      const lb = el.labels?.[0];
      if (lb) target = lb;
    }
    if (seen.has(target)) continue;
    seen.add(target);
    const base = { selector: sel(target), text: label(target) };
    const ex = (reason: string) => out.exempt.push({ kind: "tap-target", reason, ...base });
    if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") { ex("disabled"); continue; }
    if (!visible(target)) { ex("ẩn (display/visibility/opacity)"); continue; }
    const r = target.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) { ex("kích thước 0"); continue; }
    if (r.right <= 0 || r.bottom <= 0) { ex(target.getAttribute("href")?.startsWith("#") ? "skip link chưa focus (ngoài khung nhìn)" : "ngoài khung nhìn phía âm"); continue; }
    if (r.width <= 1 || r.height <= 1) { ex("sr-only (<=1px)"); continue; }
    // Cụm furigana tra từ nằm giữa câu chữ (WCAG 2.5.8 ngoại lệ Inline).
    if (target.classList.contains("ruby-hit")) { ex("cụm furigana tra từ inline trong câu chữ"); continue; }
    // Liên kết inline giữa câu chữ (WCAG 2.5.8 ngoại lệ Inline).
    if (target instanceof HTMLAnchorElement && getComputedStyle(target).display === "inline") {
      let block: Element | null = target.parentElement;
      while (block && getComputedStyle(block).display === "inline") block = block.parentElement;
      const rest = (block?.textContent ?? "").replace(target.textContent ?? "", "").trim();
      if (rest.length > 0) { ex("liên kết inline trong câu chữ"); continue; }
    }
    out.tapChecked++;
    if (!out.minTap || Math.min(r.width, r.height) < Number(out.minTap.split("x").map(Number).sort((a, b) => a - b)[0])) out.minTap = `${Math.round(r.width)}x${Math.round(r.height)}`;
    if (r.width < minTap - 0.5 || r.height < minTap - 0.5) {
      out.violations.push({ kind: "tap-target", ...base, detail: `${Math.round(r.width * 10) / 10}x${Math.round(r.height * 10) / 10}` });
    }
  }

  // ---- cỡ chữ ----
  const bodyFs = parseFloat(getComputedStyle(document.body).fontSize);
  if (bodyFs !== 16) out.violations.push({ kind: "body-font", selector: "body", text: "", detail: `${bodyFs}px (mong đợi 16px)` });

  const clipped = (el: Element) => {
    for (let a: Element | null = el; a && a !== document.documentElement; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflow !== "visible" || cs.clipPath !== "none") {
        const ar = a.getBoundingClientRect();
        if (ar.width === 0 || ar.height === 0) return true;
      }
    }
    return false;
  };
  const skipText = (el: Element) =>
    !!el.closest('rt, svg, script, style, noscript, [aria-hidden="true"], [hidden]') || !visible(el) || clipped(el);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent ?? "";
    if (!text.trim()) continue;
    const el = n.parentElement;
    if (!el) continue;
    if (el.closest("rt")) { out.exempt.push({ kind: "font-size", reason: "rt furigana", selector: sel(el), text: short(text) }); continue; }
    if (el.closest("svg")) { out.exempt.push({ kind: "font-size", reason: "chữ trong SVG minh họa", selector: sel(el), text: short(text) }); continue; }
    if (skipText(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const rects = Array.from(range.getClientRects()).filter((x) => x.width > 0 && x.height > 0);
    if (rects.length === 0) continue;
    // sr-only: hộp 1px.
    if (rects.every((x) => x.width <= 1 || x.height <= 1)) continue;
    out.textChecked++;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < out.minFont) out.minFont = fs;
    if (fs < minFont - 0.01) {
      out.violations.push({ kind: "font-size", selector: sel(el), text: short(text), detail: `${fs}px` });
    } else if (fs < 16 && el.closest("p")) {
      out.info.push(`${fs}px trong <p>: ${short(text)}`);
    }
  }
  for (const el of Array.from(document.querySelectorAll("input:not([type=hidden]), textarea, select"))) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < minFont - 0.01) out.violations.push({ kind: "font-size", selector: sel(el), text: short((el as HTMLInputElement).placeholder || (el as HTMLInputElement).value || ""), detail: `${fs}px (trường nhập)` });
  }
  return out;
}

/** Cuộn hết trang để kích hoạt hiện dần, về đầu, rồi chờ mọi [data-motion] có is-in và opacity 1. */
async function settle(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  const vh = page.viewportSize()!.height;
  for (let y = 0; y < h; y += Math.round(vh * 0.7)) {
    await page.mouse.wheel(0, Math.round(vh * 0.7));
    await page.waitForTimeout(60);
  }
  // Mở mọi <details> để đo cả nội dung gập (nguồn media, Fold...).
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(150);
  await expect
    .poll(() => page.$$eval("[data-motion]:not(.is-in)", (els) => els.length), { timeout: 8000 })
    .toBe(0)
    .catch(() => {});
  await expect
    .poll(() => page.$$eval("[data-motion].is-in", (els) => els.every((e) => getComputedStyle(e).opacity === "1")), { timeout: 5000 })
    .toBe(true)
    .catch(() => {});
  await page.waitForTimeout(500); // số đếm, hiệu ứng lật
}

// ---------- ca kiểm thử ----------

type Setup = (page: Page) => Promise<void>;
interface Screen { route: string; label?: string; auth: "public" | "app" | "onboarding"; after?: (page: Page) => Promise<void>; mock?: { learned?: boolean } }

const PUBLIC = ["/gioi-thieu", "/dang-nhap", "/dang-ky", "/quen-mat-khau", "/kiem-tra-hop-thu", "/nguon-du-lieu", "/chinh-sach-rieng-tu", "/dieu-khoan"];
const SCREENS: Screen[] = [
  ...PUBLIC.map((route) => ({ route, auth: "public" as const })),
  { route: "/cai-app", auth: "app" }, // thực tế nằm trong nhóm (app): cần đăng nhập
  { route: "/", auth: "app" },
  { route: "/khoi-dau", auth: "onboarding" },
  { route: "/hoc", auth: "app" },
  {
    route: "/on-tap", label: "/on-tap (mặt trước)", auth: "app",
    after: async (p) => { await beginReview(p); },
  },
  {
    route: "/on-tap", label: "/on-tap (sau khi lật)", auth: "app",
    after: async (p) => {
      await beginReview(p);
      await p.keyboard.press("Space");
      await expect(p.getByRole("button", { name: /^Nhớ/ })).toBeVisible();
    },
  },
  { route: "/trac-nghiem", label: "/trac-nghiem (chọn chế độ)", auth: "app" },
  {
    route: "/trac-nghiem", label: "/trac-nghiem (đang làm)", auth: "app",
    after: async (p) => { await p.getByRole("button", { name: "Bắt đầu" }).click(); await expect(p.getByTestId("quiz-prompt")).toBeVisible(); },
  },
  { route: "/thi-thu", label: "/thi-thu (chọn đề)", auth: "app", mock: { learned: false } },
  {
    route: "/thi-thu", label: "/thi-thu (đang làm)", auth: "app", mock: { learned: false },
    after: async (p) => {
      await p.getByRole("button", { name: "Bắt đầu" }).click();
      await expect(p.getByRole("heading", { level: 1, name: /Phần 1\/4/ })).toBeVisible();
    },
  },
  { route: "/on-loi-sai", auth: "app" },
  { route: "/luyen-tu", auth: "app" },
  { route: "/thong-ke", auth: "app" },
  { route: "/lo-trinh", auth: "app" },
  { route: "/lo-trinh/n5/1", auth: "app" },
  { route: "/da-luu", label: "/da-luu (trống)", auth: "app" },
  {
    route: "/da-luu", label: "/da-luu (có mục)", auth: "app",
    after: async (p) => {
      await p.evaluate(() => {
        const mk = (id: string, kind: string, text: string, reading: string, hanViet: string | null, t: number) => ({ id, kind, text, reading, hanViet, meaning: "nghĩa mẫu", level: "N5", savedAt: t });
        localStorage.setItem("nihongo:saved:00000000-0000-4000-8000-000000000001", JSON.stringify([mk("vocab:1", "vocab", "学生", "がくせい", null, 1), mk("kanji:日", "kanji", "日", "ニチ、ひ", "NHẬT", 2)]));
      });
      await p.reload();
      await expect(p.getByTestId("saved-count")).toHaveText("2 mục");
    },
  },
  { route: "/kana", auth: "app" },
  { route: "/ngu-phap", auth: "app" },
  { route: "/ngu-phap/wa-desu", auth: "app" },
  { route: "/doc", auth: "app" },
  { route: "/doc/doc-a", auth: "app" },
  { route: "/nghe", auth: "app" },
  { route: "/nghe/nghe-a", auth: "app" },
  { route: "/noi", auth: "app" },
  { route: "/noi/nghe-a", auth: "app" },
  { route: "/kaiwa", auth: "app" },
  { route: "/kaiwa/kaiwa-a", auth: "app" },
  { route: "/cai-dat", auth: "app" },
];
void (null as unknown as Setup);

const collected: { violations: Violation[]; exempt: Exempt[]; info: { route: string; viewport: string; note: string }[]; checked: Record<string, { tap: number; text: number; smallestTap: string; smallestFont: number }> } = {
  violations: [], exempt: [], info: [], checked: {},
};

for (const [vw, vh] of [[375, 812], [1280, 800]] as const) {
  test.describe(`NFR-07/08 ${vw}x${vh}`, () => {
    test.use({ viewport: { width: vw, height: vh } });
    test.setTimeout(90_000);

    for (const s of SCREENS) {
      const name = s.label ?? s.route;
      test(`${name}: cỡ chữ >= 14px, vùng bấm >= 44px`, async ({ page }) => {
        if (s.auth !== "public") {
          await mockLoggedInBackend(page, s.auth !== "onboarding");
          await mockData(page, s.mock);
          if (s.auth === "onboarding") await loginAndWaitOnboarding(page);
          else await loginAndWaitHome(page);
          if (s.route !== "/" && s.auth !== "onboarding") await page.goto(s.route);
        } else {
          await page.goto(s.route);
        }
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 15_000 });
        if (s.after) await s.after(page);
        await settle(page);

        const m = await page.evaluate(measureInPage, [MIN_TAP, MIN_FONT] as [number, number]);
        const vp = `${vw}x${vh}`;
        const key = `${name} @${vp}`;
        collected.checked[key] = { tap: m.tapChecked, text: m.textChecked, smallestTap: m.minTap, smallestFont: m.minFont };
        const vs: Violation[] = m.violations.map((v) => ({ route: name, viewport: vp, ...v }));
        collected.violations.push(...vs);
        collected.exempt.push(...m.exempt.map((e) => ({ route: name, viewport: vp, ...e })));
        collected.info.push(...m.info.map((note) => ({ route: name, viewport: vp, note })));

        // Chắc chắn có đo thật (trang không rỗng).
        expect(m.textChecked, `${key}: không đo được chữ nào`).toBeGreaterThan(0);
        const report = vs.map((v) => `  [${v.kind}] ${v.detail}  ${v.selector}  "${v.text}"`).join("\n");
        expect(vs, `${vs.length} vi phạm ở ${key}:\n${report}`).toEqual([]);
      });
    }
  });
}

test.afterAll(() => {
  if (!AUDIT_FILE) return;
  mkdirSync(dirname(AUDIT_FILE), { recursive: true });
  writeFileSync(
    AUDIT_FILE,
    JSON.stringify(
      {
        generated: new Date().toISOString(),
        rule: { tapTargetMinPx: MIN_TAP, fontMinPx: MIN_FONT, bodyFontPx: 16 },
        totals: { violations: collected.violations.length, exempt: collected.exempt.length },
        violations: collected.violations,
        exempt: collected.exempt,
        infoParagraphsBetween14And16: collected.info,
        checked: collected.checked,
      },
      null,
      2,
    ),
  );
});
