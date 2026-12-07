import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

const sample = JSON.parse(readFileSync("tests/fixtures/queue-sample.json", "utf8")) as {
  due: unknown[];
  new_done_today: number;
  new_candidates: unknown[];
};
// Một thẻ đến hạn, không thẻ mới: phiên xong sau một lần chấm.
const queue1 = { ...sample, due: [sample.due[0]], new_candidates: [], new_done_today: 0 };

async function gradeOne(page: Page) {
  await page.getByRole("link", { name: "Bắt đầu ôn" }).click();
  await expect(page).toHaveURL(/\/on-tap$/);
  await expect(page.getByRole("button", { name: /Lật thẻ/ })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: /^Nhớ/ })).toBeVisible();
  await page.keyboard.press("3");
  await expect(page.getByRole("heading", { name: "Xong rồi." })).toBeVisible();
}

test("lượt ôn bị máy chủ từ chối (đồng hồ lệch) được báo cho người dùng", async ({ page }) => {
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/rpc/get_today_queue", (r) => r.fulfill({ json: queue1 }));
  await page.route("**/rest/v1/rpc/submit_reviews", (r) => {
    const body = JSON.parse(r.request().postData() ?? "{}") as { p_reviews: { review_id: string }[] };
    return r.fulfill({ json: body.p_reviews.map((x) => ({ review_id: x.review_id, status: "rejected" })) });
  });
  await loginAndWaitHome(page);
  await gradeOne(page);
  await expect(page.getByTestId("rejected-notice")).toHaveText(
    "1 lượt ôn không lưu được. Kiểm tra giờ trên máy rồi thử lại.",
  );
  await page.getByRole("button", { name: "Đã hiểu" }).click();
  await expect(page.getByTestId("rejected-notice")).toHaveCount(0);
});

test("mở phiên ôn khi còn lượt chưa gửi: chờ gửi xong rồi mới tải hàng đợi", async ({ page }) => {
  await mockLoggedInBackend(page);
  const order: string[] = [];
  let failSubmit = true;
  await page.route("**/rest/v1/rpc/get_today_queue", (r) => {
    order.push("queue");
    return r.fulfill({ json: queue1 });
  });
  await page.route("**/rest/v1/rpc/submit_reviews", async (r) => {
    if (failSubmit) return r.abort("failed");
    const body = JSON.parse(r.request().postData() ?? "{}") as { p_reviews: { review_id: string }[] };
    await new Promise((res) => setTimeout(res, 800)); // máy chủ chậm nhưng dưới 3 giây
    order.push("submit-done");
    return r.fulfill({ json: body.p_reviews.map((x) => ({ review_id: x.review_id, status: "accepted" })) });
  });
  await loginAndWaitHome(page);
  await gradeOne(page);
  await expect(page.getByTestId("send-status")).toContainText("Còn 1 lượt chưa gửi");

  failSubmit = false;
  order.length = 0;
  await page.getByRole("link", { name: "Về trang chính" }).click();
  await page.getByRole("link", { name: "Bắt đầu ôn" }).click();
  await expect(page.getByRole("button", { name: /Lật thẻ/ })).toBeVisible();
  expect(order).toEqual(["submit-done", "queue"]);
});

test("thiếu crypto.randomUUID (HTTP qua IP LAN, iOS cũ): vẫn mở phiên và chấm được, review_id là UUID v4", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Crypto.prototype, "randomUUID", { value: undefined, configurable: true });
  });
  await mockLoggedInBackend(page);
  await page.route("**/rest/v1/rpc/get_today_queue", (r) => r.fulfill({ json: queue1 }));
  const ids: string[] = [];
  await page.route("**/rest/v1/rpc/submit_reviews", (r) => {
    const body = JSON.parse(r.request().postData() ?? "{}") as { p_reviews: { review_id: string }[] };
    ids.push(...body.p_reviews.map((x) => x.review_id));
    return r.fulfill({ json: body.p_reviews.map((x) => ({ review_id: x.review_id, status: "accepted" })) });
  });
  await loginAndWaitHome(page);
  await gradeOne(page);
  await expect.poll(() => ids.length).toBe(1);
  expect(ids[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
