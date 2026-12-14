import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { dumpLocalDb, loginAndWaitHome, mockLoggedInBackend, seedLocalDb } from "./helpers";

const ME = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-0000000000b2";

const WRONG = "Mật khẩu không đúng.";
const FAILED = "Chưa xóa được tài khoản. Dữ liệu của bạn vẫn còn nguyên. Hãy thử lại.";

async function openSettings(page: Page) {
  await mockLoggedInBackend(page, true);
  await loginAndWaitHome(page);
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("link", { name: "Cài đặt" }).click();
  // Lần đầu mở /cai-dat lúc server vừa khởi động (nhiều worker song song) có thể quá 5s.
  await expect(page).toHaveURL(/\/cai-dat/, { timeout: 15_000 });
  await expect(page.getByLabel("Thẻ mới mỗi ngày")).toBeVisible({ timeout: 15_000 });
}

async function openDialog(page: Page) {
  await page.getByRole("button", { name: "Xóa tài khoản" }).click();
  const dialog = page.getByRole("dialog", { name: "Xóa tài khoản?" });
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe("xóa tài khoản (S-13)", () => {
  test("mở hộp: focus vào ô mật khẩu, nút vô hiệu khi rỗng, Escape đóng và trả focus", async ({ page }) => {
    await openSettings(page);
    const dialog = await openDialog(page);
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await expect(dialog.getByLabel("Nhập lại mật khẩu")).toBeFocused();
    await expect(dialog.getByLabel("Nhập lại mật khẩu")).toHaveAttribute("autocomplete", "current-password");
    const del = dialog.getByRole("button", { name: "Xóa vĩnh viễn" });
    await expect(del).toHaveAttribute("aria-disabled", "true");
    await expect(del).not.toHaveAttribute("disabled"); // aria-disabled, không phải disabled: vẫn focus được
    await expect(dialog.getByText("Nhập mật khẩu để mở nút xóa.")).toBeVisible();
    await del.click({ force: true });
    await expect(dialog).toBeVisible(); // bấm khi chưa nhập không gửi gì
    await dialog.getByLabel("Nhập lại mật khẩu").fill("abc");
    await expect(del).not.toHaveAttribute("aria-disabled", "true");
    await expect(dialog.getByText("Nhập mật khẩu để mở nút xóa.")).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Xóa tài khoản" })).toBeFocused();
  });

  test("bấm vào lề trong hộp không đóng; bấm nền mờ (ngoài hộp) thì đóng", async ({ page }) => {
    await openSettings(page);
    const dialog = await openDialog(page);
    const box = (await dialog.boundingBox())!;
    // Lề p-6 (24px) của chính <dialog>: góc trong hộp, cách mép 4px.
    await page.mouse.click(box.x + 4, box.y + 4);
    await expect(dialog).toBeVisible();
    await page.mouse.click(box.x + box.width - 4, box.y + box.height - 4);
    await expect(dialog).toBeVisible();
    // Nền mờ: ngoài hộp.
    await page.mouse.click(Math.max(2, box.x - 12), Math.max(2, box.y - 12));
    await expect(dialog).toBeHidden();
  });

  test("đang gửi: nút bận (disabled + aria-busy), khác với trạng thái chưa nhập", async ({ page }) => {
    await openSettings(page);
    await page.route("**/api/account/delete", async (route) => {
      await new Promise((r) => setTimeout(r, 800));
      await route.fulfill({ status: 500, json: { error: "khong-xoa-duoc" } });
    });
    const dialog = await openDialog(page);
    await dialog.getByLabel("Nhập lại mật khẩu").fill("abc");
    const del = dialog.getByRole("button", { name: "Xóa vĩnh viễn" });
    await del.click();
    await expect(del).toBeDisabled();
    await expect(del).toHaveAttribute("aria-busy", "true");
    await expect(del).not.toHaveAttribute("aria-disabled", "true");
    await expect(dialog.getByRole("alert")).toHaveText(FAILED);
    await expect(del).not.toHaveAttribute("disabled");
  });

  test("Tab và Shift+Tab không thoát khỏi hộp", async ({ page }) => {
    await openSettings(page);
    const dialog = await openDialog(page);
    await dialog.getByLabel("Nhập lại mật khẩu").fill("abc");
    const inside = () => page.evaluate(() => !!document.activeElement?.closest("[role=dialog]"));
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      expect(await inside()).toBe(true);
    }
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Shift+Tab");
      expect(await inside()).toBe(true);
    }
  });

  test("đăng xuất: chỉ xóa dữ liệu IndexedDB của người đang đăng xuất, giữ của tài khoản khác", async ({ page }) => {
    await openSettings(page);
    await seedLocalDb(page, {
      outbox: [
        { review_id: "mine-1", userId: ME },
        { review_id: "other-1", userId: OTHER },
      ],
      session: [ME, OTHER],
      recordings: [
        { key: `${ME}|noi|a|0`, userId: ME },
        { key: `${OTHER}|noi|a|0`, userId: OTHER },
      ],
    });
    // Lượt của ME không gửi được: hộp cảnh báo hiện, chọn "Vẫn đăng xuất".
    await page.route("**/rest/v1/rpc/submit_reviews", (r) => r.abort("failed"));
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await page.getByRole("button", { name: "Vẫn đăng xuất" }).click();
    await expect(page).toHaveURL(/\/dang-nhap$/);
    expect(await dumpLocalDb(page)).toEqual({
      outbox: ["other-1"],
      session: [OTHER],
      recordings: [`${OTHER}|noi|a|0`],
    });
  });

  test("403 sai mật khẩu: báo đúng câu, dữ liệu cục bộ còn nguyên", async ({ page }) => {
    await openSettings(page);
    await page.route("**/api/account/delete", (route) => route.fulfill({ status: 403, json: { error: "sai-mat-khau" } }));
    await page.evaluate(() => new Promise<void>((r) => (indexedDB.open("nihongo-test").onsuccess = () => r())));
    const dialog = await openDialog(page);
    await dialog.getByLabel("Nhập lại mật khẩu").fill("sai");
    await dialog.getByRole("button", { name: "Xóa vĩnh viễn" }).click();
    await expect(dialog.getByRole("alert")).toHaveText(WRONG);
    await expect(dialog).toBeVisible();
    const names = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
    expect(names).toContain("nihongo-test");
  });

  test("500: báo chưa xóa được, không chuyển trang", async ({ page }) => {
    await openSettings(page);
    await page.route("**/api/account/delete", (route) => route.fulfill({ status: 500, json: { error: "khong-xoa-duoc" } }));
    const dialog = await openDialog(page);
    await dialog.getByLabel("Nhập lại mật khẩu").fill("abc");
    await dialog.getByRole("button", { name: "Xóa vĩnh viễn" }).click();
    await expect(dialog.getByRole("alert")).toHaveText(FAILED);
    await expect(page).toHaveURL(/\/cai-dat$/);
  });

  test("200: xóa dữ liệu cục bộ, về /dang-nhap?da-xoa=1 và báo đã xóa", async ({ page }) => {
    await openSettings(page);
    let body = "";
    await page.route("**/api/account/delete", (route) => {
      body = route.request().postData() ?? "";
      return route.fulfill({ status: 200, json: { ok: true } });
    });
    await seedLocalDb(page, {
      outbox: [
        { review_id: "mine-1", userId: ME },
        { review_id: "other-1", userId: OTHER },
      ],
      session: [ME, OTHER],
      recordings: [
        { key: `${ME}|noi|a|0`, userId: ME },
        { key: `${OTHER}|noi|a|0`, userId: OTHER },
      ],
    });
    const dialog = await openDialog(page);
    await dialog.getByLabel("Nhập lại mật khẩu").fill("matkhau-hop-le");
    await dialog.getByRole("button", { name: "Xóa vĩnh viễn" }).click();
    await expect(page).toHaveURL(/\/dang-nhap\?da-xoa=1$/);
    await expect(page.getByText("Tài khoản đã được xóa.")).toBeVisible();
    expect(JSON.parse(body)).toEqual({ password: "matkhau-hop-le" });
    // Chỉ dữ liệu của tài khoản vừa xóa mất; tài khoản khác trên cùng máy giữ nguyên.
    expect(await dumpLocalDb(page)).toEqual({
      outbox: ["other-1"],
      session: [OTHER],
      recordings: [`${OTHER}|noi|a|0`],
    });
  });

  for (const [w, h] of [
    [1280, 800],
    [375, 812],
  ] as const) {
    test(`axe 0 vi phạm A/AA khi hộp mở ở ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await openSettings(page);
      await openDialog(page);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
    });
  }
});

/** Giả /auth/v1/user: client dùng để biết loại tài khoản (chỉ hiển thị; máy chủ mới quyết định). */
async function mockUser(page: Page, providers: string[], lastSignInAt: string) {
  await page.route("**/auth/v1/user", (route) =>
    route.fulfill({
      json: {
        id: "00000000-0000-4000-8000-000000000001",
        aud: "authenticated",
        role: "authenticated",
        email: "hoc@example.test",
        app_metadata: {},
        user_metadata: {},
        created_at: "2026-11-18T00:00:00Z",
        last_sign_in_at: lastSignInAt,
        identities: providers.map((provider) => ({ provider, identity_id: provider, id: provider })),
      },
    }),
  );
}

test.describe("xóa tài khoản Google (không mật khẩu)", () => {
  const recent = () => new Date(Date.now() - 60_000).toISOString();
  const old = () => new Date(Date.now() - 30 * 60_000).toISOString();

  test("tài khoản email: vẫn hỏi mật khẩu", async ({ page }) => {
    await mockLoggedInBackend(page, true);
    await mockUser(page, ["email"], old());
    await loginAndWaitHome(page);
    await page.getByRole("link", { name: "Cài đặt" }).click();
    await expect(page.getByLabel("Thẻ mới mỗi ngày")).toBeVisible();
    const dialog = await openDialog(page);
    await expect(dialog.getByLabel("Nhập lại mật khẩu")).toBeVisible();
    await expect(dialog.getByLabel("Gõ XÓA để xác nhận")).toHaveCount(0);
  });

  test("chỉ Google: gõ XÓA mở nút, gửi confirm, xóa xong về đăng nhập", async ({ page }) => {
    await mockLoggedInBackend(page, true);
    await mockUser(page, ["google"], recent());
    await loginAndWaitHome(page);
    await page.getByRole("link", { name: "Cài đặt" }).click();
    await expect(page.getByLabel("Thẻ mới mỗi ngày")).toBeVisible();
    let body = "";
    await page.route("**/api/account/delete", (route) => {
      body = route.request().postData() ?? "";
      return route.fulfill({ status: 200, json: { ok: true } });
    });
    const dialog = await openDialog(page);
    const input = dialog.getByLabel("Gõ XÓA để xác nhận");
    await expect(input).toBeFocused();
    await expect(dialog.getByLabel("Nhập lại mật khẩu")).toHaveCount(0);
    const del = dialog.getByRole("button", { name: "Xóa vĩnh viễn" });
    await expect(del).toHaveAttribute("aria-disabled", "true");
    await input.fill("xin");
    await expect(del).toHaveAttribute("aria-disabled", "true");
    await input.fill("XÓA");
    await expect(del).not.toHaveAttribute("aria-disabled", "true");
    await del.click();
    await expect(page).toHaveURL(/\/dang-nhap\?da-xoa=1$/);
    expect(JSON.parse(body)).toEqual({ confirm: "XÓA" });
  });

  test("máy chủ trả can-dang-nhap-lai: hiện thông báo và nút đăng nhập lại", async ({ page }) => {
    await mockLoggedInBackend(page, true);
    await mockUser(page, ["google"], recent());
    await loginAndWaitHome(page);
    await page.getByRole("link", { name: "Cài đặt" }).click();
    await expect(page.getByLabel("Thẻ mới mỗi ngày")).toBeVisible();
    await page.route("**/api/account/delete", (route) => route.fulfill({ status: 401, json: { error: "can-dang-nhap-lai" } }));
    const dialog = await openDialog(page);
    await dialog.getByLabel("Gõ XÓA để xác nhận").fill("XÓA");
    await dialog.getByRole("button", { name: "Xóa vĩnh viễn" }).click();
    await expect(dialog.getByText("Để an toàn, hãy đăng nhập lại bằng Google rồi xóa trong vòng 10 phút.")).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Đăng nhập lại bằng Google" })).toBeVisible();
  });

  test("đăng nhập quá 10 phút: báo trước, nút đăng nhập lại gọi OAuth với luong=google-xoa", async ({ page }) => {
    await mockLoggedInBackend(page, true);
    await mockUser(page, ["google"], old());
    await loginAndWaitHome(page);
    await page.getByRole("link", { name: "Cài đặt" }).click();
    await expect(page.getByLabel("Thẻ mới mỗi ngày")).toBeVisible();
    let authorize = "";
    await page.route("**/auth/v1/authorize**", (route) => {
      authorize = route.request().url();
      return route.fulfill({ status: 200, contentType: "text/html", body: "<p>google</p>" });
    });
    const dialog = await openDialog(page);
    await expect(dialog.getByText("Để an toàn, hãy đăng nhập lại bằng Google rồi xóa trong vòng 10 phút.")).toBeVisible();
    await dialog.getByRole("button", { name: "Đăng nhập lại bằng Google" }).click();
    await expect.poll(() => authorize).toContain("provider=google");
    expect(decodeURIComponent(authorize)).toContain("/auth/confirm?luong=google-xoa");
  });

  test("/cai-dat?xoa-tai-khoan=1 mở sẵn hộp xóa; axe 0 vi phạm", async ({ page }) => {
    await mockLoggedInBackend(page, true);
    await mockUser(page, ["google"], recent());
    await loginAndWaitHome(page);
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/cai-dat?xoa-tai-khoan=1");
    const dialog = page.getByRole("dialog", { name: "Xóa tài khoản?" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Gõ XÓA để xác nhận")).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
  });

  test("/cai-dat?loi=google: hiện thông báo lỗi", async ({ page }) => {
    await mockLoggedInBackend(page, true);
    await loginAndWaitHome(page);
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/cai-dat?loi=google");
    await expect(page.getByText("Chưa đăng nhập lại được bằng Google. Hãy thử lại.")).toBeVisible();
  });
});

test.describe("POST /api/account/delete (route thật)", () => {
  const url = "/api/account/delete";
  const json = { "Content-Type": "application/json" };

  test("không có Origin: 403", async ({ request }) => {
    const res = await request.post(url, { headers: json, data: { password: "x" } });
    expect(res.status()).toBe(403);
    expect(await res.json()).toEqual({ error: "origin" });
  });

  test("Origin lạ: 403", async ({ request }) => {
    const res = await request.post(url, { headers: { ...json, Origin: "https://evil.example" }, data: { password: "x" } });
    expect(res.status()).toBe(403);
  });

  test("content-type sai: 415", async ({ request, baseURL }) => {
    const res = await request.post(url, {
      headers: { "Content-Type": "text/plain", Origin: baseURL! },
      data: '{"password":"x"}',
    });
    expect(res.status()).toBe(415);
  });

  test("body chỉ có confirm nhưng không có phiên: 401", async ({ request, baseURL }) => {
    const res = await request.post(url, { headers: { ...json, Origin: baseURL! }, data: { confirm: "XÓA" } });
    expect(res.status()).toBe(401);
  });

  test("body sai: 400", async ({ request, baseURL }) => {
    const res = await request.post(url, { headers: { ...json, Origin: baseURL! }, data: { password: "" } });
    expect(res.status()).toBe(400);
  });

  test("không có phiên: 401", async ({ request, baseURL }) => {
    const res = await request.post(url, { headers: { ...json, Origin: baseURL! }, data: { password: "x" } });
    expect(res.status()).toBe(401);
    expect(await res.json()).toEqual({ error: "chua-dang-nhap" });
  });

  test("GET không được hỗ trợ: 405", async ({ request }) => {
    const res = await request.get(url);
    expect(res.status()).toBe(405);
  });
});
