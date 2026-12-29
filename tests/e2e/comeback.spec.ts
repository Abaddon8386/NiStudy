import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

interface Item {
  card: { id: string; kind: string; level?: string | null };
  [k: string]: unknown;
}
interface Queue {
  due: Item[];
  new_done_today: number;
  new_candidates: Item[];
}

const sample = JSON.parse(readFileSync("tests/fixtures/queue-sample.json", "utf8")) as Queue;

/** `n` thẻ vocab đến hạn (đã sắp từ quá hạn lâu nhất: v0 trước) + thẻ mới của mẫu. */
function queueWith(n: number): Queue {
  const tpl = sample.due[0];
  return {
    ...sample,
    due: Array.from({ length: n }, (_, i) => ({ ...tpl, card: { ...tpl.card, id: `vocab:${1000 + i}` } })),
  };
}

const dash = (streak: number, studiedToday: boolean) => ({
  due_count: 3,
  new_done_today: 0,
  new_per_day: 10,
  review_limit: 100,
  streak,
  total_days: 20,
  xp_total: 100,
  xp_today: 0,
  median_seconds_7d: null,
  exam_date: null,
  studied_today: studiedToday,
  level: "N5",
  study_days_35: [],
});

async function open(page: Page, queue: Queue, dashboard = dash(2, true)) {
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/rpc/get_today_queue", (r) => r.fulfill({ json: queue }));
  await page.route("**/rest/v1/rpc/get_dashboard", (r) => r.fulfill({ json: dashboard }));
  await page.route("**/rest/v1/rpc/submit_reviews", (r) => {
    const body = JSON.parse(r.request().postData() ?? "{}") as { p_reviews: { review_id: string }[] };
    return r.fulfill({ json: body.p_reviews.map((x) => ({ review_id: x.review_id, status: "accepted" })) });
  });
  await loginAndWaitHome(page);
  await page.goto("/on-tap");
}

const flip = (page: Page) => page.getByRole("button", { name: /Lật thẻ/ });
const progress = (page: Page) => page.locator("header p[aria-live]");

async function gradeAll(page: Page, n: number) {
  for (let i = 0; i < n; i++) {
    await expect(flip(page)).toBeVisible();
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: /^Nhớ/ })).toBeVisible();
    await page.keyboard.press("3");
  }
}

test.describe("quay lại sau khi nghỉ", () => {
  test("từ 60 thẻ đến hạn hiện gợi ý; chọn 30 thẻ: phiên 30 thẻ cũ, không thẻ mới", async ({ page }) => {
    await open(page, queueWith(80));
    await expect(page.getByTestId("start-due")).toHaveText("80 đến hạn");
    const box = page.getByTestId("comeback");
    await expect(box).toContainText("Bạn có 80 thẻ dồn lại. Ôn 30 thẻ cũ trước, tạm chưa học thẻ mới?");
    await expect(page.getByRole("button", { name: "Bắt đầu ôn" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Ôn hết như bình thường" })).toBeVisible();
    await page.getByRole("button", { name: "Ôn 30 thẻ trước" }).click();
    await expect(progress(page)).toContainText("1 / 30");
    await expect(page.getByText("Thẻ mới", { exact: true })).toHaveCount(0);
  });

  test("Ôn hết như bình thường: cả hàng chờ gồm thẻ mới", async ({ page }) => {
    await open(page, queueWith(80));
    await page.getByRole("button", { name: "Ôn hết như bình thường" }).click();
    const [a, b] = (await progress(page).innerText()).match(/(\d+) \/ (\d+)/)!.slice(1).map(Number);
    expect(a).toBe(1);
    expect(b).toBeGreaterThan(80);
  });

  test("dưới 60 thẻ đến hạn: không hiện gợi ý", async ({ page }) => {
    await open(page, queueWith(59));
    await expect(page.getByRole("button", { name: "Bắt đầu ôn" })).toBeVisible();
    await expect(page.getByTestId("comeback")).toHaveCount(0);
  });

  test("Enter chọn mặc định (30 thẻ); khôi phục phiên giữ đúng danh sách 30 thẻ", async ({ page }) => {
    await open(page, queueWith(80));
    await expect(page.getByRole("button", { name: "Ôn 30 thẻ trước" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(progress(page)).toContainText("1 / 30");
    await page.keyboard.press("Space");
    await page.keyboard.press("3");
    await expect(progress(page)).toContainText("2 / 30");
    await page.waitForTimeout(300); // chờ snapshot ghi nền
    await page.reload();
    await expect(progress(page)).toContainText("2 / 30");
  });

  test("xong 30 thẻ: tổng kết có Ôn tiếp, bấm thì tải lại hàng chờ", async ({ page }) => {
    await open(page, queueWith(80));
    await page.getByRole("button", { name: "Ôn 30 thẻ trước" }).click();
    await gradeAll(page, 30);
    await expect(page.getByRole("heading", { name: "Xong rồi." })).toBeVisible();
    await page.getByRole("button", { name: "Ôn tiếp" }).click();
    await expect(page.getByTestId("comeback")).toBeVisible();
  });

  test("lệnh xóa snapshot bị treo: Ôn tiếp không khôi phục phiên vừa xong", async ({ page }) => {
    // Lệnh xóa ở store "session" không bao giờ xong (IndexedDB chậm hơn hạn chờ): snapshot còn thẻ cuối vẫn nằm đó.
    await page.addInitScript(() => {
      const original = IDBObjectStore.prototype.delete;
      IDBObjectStore.prototype.delete = function (this: IDBObjectStore, key: IDBValidKey | IDBKeyRange) {
        if (this.name !== "session") return original.call(this, key);
        return new Promise(() => {}) as unknown as IDBRequest<undefined>;
      };
    });
    await open(page, queueWith(80));
    await page.getByRole("button", { name: "Ôn 30 thẻ trước" }).click();
    await gradeAll(page, 30);
    await expect(page.getByRole("heading", { name: "Xong rồi." })).toBeVisible();
    await page.getByRole("button", { name: "Ôn tiếp" }).click();
    await expect(page.getByTestId("comeback")).toBeVisible({ timeout: 10_000 }); // gồm tối đa 3s chờ chuỗi ghi
    await expect(flip(page)).toHaveCount(0);
  });

  test("ôn bớt rồi tải lại giữa phiên: cuối phiên vẫn có Ôn tiếp", async ({ page }) => {
    await open(page, queueWith(80));
    await page.getByRole("button", { name: "Ôn 30 thẻ trước" }).click();
    await gradeAll(page, 1);
    await expect(progress(page)).toContainText("2 / 30");
    await page.waitForTimeout(300); // chờ snapshot ghi nền
    await page.reload();
    await expect(progress(page)).toContainText("2 / 30");
    await gradeAll(page, 29);
    await expect(page.getByRole("heading", { name: "Xong rồi." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ôn tiếp" })).toBeVisible();
  });

  for (const [w, h] of [[375, 812], [1440, 900]] as const) {
    test(`axe sạch, không tràn ngang, nút ≥44px ở ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page, queueWith(80));
      await expect(page.getByTestId("comeback")).toBeVisible();
      await page.waitForTimeout(500);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over).toBeLessThanOrEqual(0);
      for (const name of ["Ôn 30 thẻ trước", "Ôn hết như bình thường"]) {
        const b = await page.getByRole("button", { name }).boundingBox();
        expect(b!.height).toBeGreaterThanOrEqual(44);
      }
      await page.screenshot({ path: `C:/Users/hai/.local/share/nihongo-visual-audit/group-c/comeback/offer-${w}.png`, fullPage: true });
    });
  }
});

test.describe("mốc chuỗi ngày", () => {
  const small = (): Queue => ({
    ...sample,
    due: sample.due,
    new_candidates: [],
  });

  test("chuỗi 6, chưa học hôm nay: sau phiên thấy Chuỗi 7 ngày; lần hai không hiện", async ({ page }) => {
    await open(page, small(), dash(6, false));
    await page.getByRole("button", { name: "Bắt đầu ôn" }).click();
    await gradeAll(page, 1);
    await expect(page.getByRole("heading", { name: "Xong rồi." })).toBeVisible();
    await expect(page.getByTestId("streak-milestone")).toContainText("Chuỗi 7 ngày!");
    await page.screenshot({ path: "C:/Users/hai/.local/share/nihongo-visual-audit/group-c/comeback/milestone.png", fullPage: true });
    // Phiên thứ hai cùng ngày (dashboard vẫn giả như cũ): đã ăn mừng nên không lặp.
    await page.goto("/on-tap");
    await page.getByRole("button", { name: "Bắt đầu ôn" }).click();
    await gradeAll(page, 1);
    await expect(page.getByRole("heading", { name: "Xong rồi." })).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page.getByTestId("streak-milestone")).toHaveCount(0);
  });

  test("đã học hôm nay (chuỗi 7 đã tính): vẫn ăn mừng đúng mốc 7, không phải 8", async ({ page }) => {
    await open(page, small(), dash(7, true));
    await page.getByRole("button", { name: "Bắt đầu ôn" }).click();
    await gradeAll(page, 1);
    await expect(page.getByTestId("streak-milestone")).toContainText("Chuỗi 7 ngày!");
  });

  test("lượt bị máy chủ từ chối: không ăn mừng và không ghi cờ", async ({ page }) => {
    await open(page, small(), dash(6, false));
    await page.route("**/rest/v1/rpc/submit_reviews", (r) => {
      const body = JSON.parse(r.request().postData() ?? "{}") as { p_reviews: { review_id: string }[] };
      return r.fulfill({ json: body.p_reviews.map((x) => ({ review_id: x.review_id, status: "rejected" })) });
    });
    await page.getByRole("button", { name: "Bắt đầu ôn" }).click();
    await gradeAll(page, 1);
    await expect(page.getByRole("heading", { name: "Xong rồi." })).toBeVisible();
    await expect(page.getByTestId("rejected-notice")).toBeVisible();
    await page.waitForTimeout(800);
    await expect(page.getByTestId("streak-milestone")).toHaveCount(0);
    const flags = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("nihongo:streak-milestones:")));
    expect(flags).toEqual([]);
  });

  test("không phải mốc (chuỗi 4 → 5): không hiện", async ({ page }) => {
    await open(page, small(), dash(4, false));
    await page.getByRole("button", { name: "Bắt đầu ôn" }).click();
    await gradeAll(page, 1);
    await expect(page.getByRole("heading", { name: "Xong rồi." })).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page.getByTestId("streak-milestone")).toHaveCount(0);
  });

  test("reduced-motion: vẫn hiện chữ; axe sạch", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, small(), dash(6, false));
    await page.getByRole("button", { name: "Bắt đầu ôn" }).click();
    await gradeAll(page, 1);
    await expect(page.getByTestId("streak-milestone")).toContainText("Chuỗi 7 ngày!");
    await page.waitForTimeout(800);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
  });

  for (const [w, h] of [[375, 812], [1440, 900]] as const) {
    test(`thẻ ăn mừng không tràn ngang ở ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page, small(), dash(6, false));
      await page.getByRole("button", { name: "Bắt đầu ôn" }).click();
      await gradeAll(page, 1);
      await expect(page.getByTestId("streak-milestone")).toBeVisible();
      // Nút "Bỏ qua hiệu ứng" (còn hiện trong ~1,7s đầu) không giao với tiêu đề hay các ô Quên/Khó nhớ/Nhớ/Dễ.
      const skip = page.getByRole("button", { name: "Bỏ qua hiệu ứng" });
      if (await skip.isVisible()) {
        const sb = (await skip.boundingBox())!;
        expect(sb.height).toBeGreaterThanOrEqual(44);
        for (const t of [page.getByRole("heading", { name: "Xong rồi." }), page.locator("dl")]) {
          const tb = (await t.boundingBox())!;
          const hit = sb.x < tb.x + tb.width && sb.x + sb.width > tb.x && sb.y < tb.y + tb.height && sb.y + sb.height > tb.y;
          expect(hit).toBe(false);
        }
      }
      await page.waitForTimeout(1500);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `C:/Users/hai/.local/share/nihongo-visual-audit/group-c/comeback/milestone-${w}.png`, fullPage: true });
    });
  }
});
