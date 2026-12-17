import { expect, test, type Page } from "@playwright/test";
import { loginAndWaitHome, mockLoggedInBackend } from "./helpers";

const USER_ID = "00000000-0000-4000-8000-000000000001";
const OTHER_ID = "00000000-0000-4000-8000-0000000000b2";
const markKey = (id: string) => `nihongo:onboarded:${id}`;

/** Giữ mọi request tới profiles cho tới khi gọi release(). */
async function holdProfiles(page: Page) {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  let hits = 0;
  await page.route("**/rest/v1/profiles**", async (route) => {
    hits++;
    await gate;
    await route.fallback();
  });
  return { release, hits: () => hits };
}

const setMark = (page: Page, id: string) => page.evaluate((k) => localStorage.setItem(k, "1"), markKey(id));
const getMark = (page: Page, id: string) => page.evaluate((k) => localStorage.getItem(k), markKey(id));

/**
 * Chỉ giữ request kiểm hồ sơ của guard (select=onboarded_at), để màn Cài đặt vẫn tải được hồ sơ.
 * responded(): số phản hồi đã tới client.
 */
async function holdGuardProfiles(page: Page) {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  let hits = 0;
  let responded = 0;
  const isGuard = (u: string) => u.includes("/rest/v1/profiles") && u.includes("select=onboarded_at");
  page.on("response", (res) => {
    if (isGuard(res.url())) responded++;
  });
  await page.route((u) => isGuard(u.toString()), async (route) => {
    hits++;
    await gate;
    await route.fallback();
  });
  return { release, hits: () => hits, responded: () => responded };
}

/** Giữ điều hướng tới /dang-nhap (RSC của router.replace hoặc tải cứng) để trang cũ còn sống lâu hơn. */
async function holdLoginNavigation(page: Page) {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.route((u) => u.pathname === "/dang-nhap", async (route) => {
    await gate;
    await route.fallback();
  });
  return { release };
}

/** Cửa sổ race: đợi dấu bị xóa, nhả request profiles, chờ phản hồi tới client + một nhịp, dấu vẫn phải null. */
async function expectMarkStaysClearedAfterProfilesResponse(
  page: Page,
  hold: Awaited<ReturnType<typeof holdGuardProfiles>>,
  id: string,
) {
  await expect.poll(() => getMark(page, id), { timeout: 10_000 }).toBeNull();
  expect(hold.hits()).toBeGreaterThan(0);
  hold.release();
  await expect.poll(hold.responded, { timeout: 10_000 }).toBeGreaterThanOrEqual(hold.hits());
  await page.waitForTimeout(500);
  expect(await getMark(page, id)).toBeNull();
}

function sessionFor(id: string) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const user = {
    id,
    aud: "authenticated",
    role: "authenticated",
    email: "khac@example.test",
    app_metadata: {},
    user_metadata: {},
    created_at: "2026-11-18T00:00:00Z",
  };
  const access_token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: id, role: "authenticated", exp })}.sig`;
  return { access_token, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "fake-refresh-b", user };
}

async function fillLogin(page: Page) {
  await page.getByLabel("Email").fill("hoc@example.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("matkhau-hop-le");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
}

const homeContent = (page: Page) => page.getByRole("link", { name: "Bắt đầu ôn" });

test.describe("AuthGuard: dấu đã qua Khởi đầu", () => {
  test("(a) có dấu: nội dung hiện khi request profiles còn bị giữ", async ({ page }) => {
    await mockLoggedInBackend(page, true);
    await loginAndWaitHome(page);
    await setMark(page, USER_ID);
    const hold = await holdProfiles(page);
    await page.goto("/");
    await expect(homeContent(page)).toBeVisible({ timeout: 10_000 });
    expect(hold.hits()).toBeGreaterThan(0);
    hold.release();
  });

  test("(a2) không có dấu: chờ máy chủ, sau đó hiện nội dung và ghi dấu", async ({ page }) => {
    await mockLoggedInBackend(page, true);
    await loginAndWaitHome(page);
    // Chờ lần kiểm hồ sơ của trang chính ghi dấu xong; xóa sớm hơn thì response đang bay ghi lại dấu.
    await expect.poll(() => getMark(page, USER_ID), { timeout: 10_000 }).toBe("1");
    await page.evaluate((k) => localStorage.removeItem(k), markKey(USER_ID));
    const hold = await holdProfiles(page);
    await page.goto("/");
    await expect.poll(hold.hits, { timeout: 15_000 }).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    await expect(homeContent(page)).toHaveCount(0);
    hold.release();
    await expect(homeContent(page)).toBeVisible();
    expect(await getMark(page, USER_ID)).toBe("1");
  });

  test("(b) chưa có dấu và onboarded_at null: không thấy nội dung, chuyển /khoi-dau", async ({ page }) => {
    await mockLoggedInBackend(page, false);
    const hold = await holdProfiles(page);
    await page.goto("/dang-nhap");
    await fillLogin(page);
    await expect.poll(hold.hits, { timeout: 15_000 }).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    await expect(homeContent(page)).toHaveCount(0);
    hold.release();
    await expect(page).toHaveURL(/\/khoi-dau$/, { timeout: 15_000 });
    await expect(homeContent(page)).toHaveCount(0);
    expect(await getMark(page, USER_ID)).toBeNull();
  });

  test("(c) dấu của tài khoản khác không áp dụng cho người đăng nhập chưa khởi đầu", async ({ page }) => {
    await mockLoggedInBackend(page, false);
    await page.goto("/dang-nhap");
    await setMark(page, OTHER_ID);
    const hold = await holdProfiles(page);
    await fillLogin(page);
    await expect.poll(hold.hits, { timeout: 15_000 }).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    await expect(homeContent(page)).toHaveCount(0);
    hold.release();
    await expect(page).toHaveURL(/\/khoi-dau$/, { timeout: 15_000 });
    // Không xóa dấu của tài khoản khác, không ghi dấu cho người này.
    expect(await getMark(page, OTHER_ID)).toBe("1");
    expect(await getMark(page, USER_ID)).toBeNull();
  });

  test("(d) có dấu nhưng máy chủ trả onboarded_at null: chuyển /khoi-dau và xóa dấu", async ({ page }) => {
    await mockLoggedInBackend(page, false);
    await page.goto("/dang-nhap");
    await setMark(page, USER_ID);
    await fillLogin(page);
    await expect(page).toHaveURL(/\/khoi-dau$/, { timeout: 15_000 });
    expect(await getMark(page, USER_ID)).toBeNull();
  });

  test("(d2) có dấu, máy chủ lỗi RLS/401: giữ nội dung, không xóa và không ghi dấu mới", async ({ page }) => {
    await mockLoggedInBackend(page, true);
    await loginAndWaitHome(page);
    await page.route("**/rest/v1/profiles**", (route) =>
      route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ code: "PGRST301", message: "jwt" }) }),
    );
    await page.evaluate((k) => localStorage.removeItem(k), markKey(USER_ID));
    await page.goto("/");
    // Không dấu + lỗi: hành vi cũ (vẫn hiện nội dung sau khi kiểm xong), nhưng không ghi dấu.
    await expect(homeContent(page)).toBeVisible();
    expect(await getMark(page, USER_ID)).toBeNull();
    await setMark(page, USER_ID);
    await page.goto("/");
    await expect(homeContent(page)).toBeVisible();
    expect(await getMark(page, USER_ID)).toBe("1");
  });

  test("(e) đăng xuất xóa dấu của người đó, giữ dấu tài khoản khác", async ({ page }) => {
    await mockLoggedInBackend(page, true);
    await loginAndWaitHome(page);
    await setMark(page, USER_ID);
    await setMark(page, OTHER_ID);
    await page.getByRole("link", { name: "Cài đặt" }).click();
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page).toHaveURL(/\/dang-nhap$/);
    expect(await getMark(page, USER_ID)).toBeNull();
    // Dấu của tài khoản khác trên cùng máy giữ nguyên (chỉ xóa dữ liệu của người đăng xuất).
    expect(await getMark(page, OTHER_ID)).toBe("1");
  });

  test("(e2) đăng xuất khi request profiles còn bay: phản hồi về muộn không ghi lại dấu", async ({ page }) => {
    await mockLoggedInBackend(page, true);
    await loginAndWaitHome(page);
    await setMark(page, USER_ID);
    const hold = await holdGuardProfiles(page);
    await page.goto("/");
    await expect(homeContent(page)).toBeVisible({ timeout: 10_000 });
    await page.getByRole("link", { name: "Cài đặt" }).click();
    await expect(page.getByLabel("Thẻ mới mỗi ngày")).toBeVisible();
    await expect.poll(hold.hits, { timeout: 10_000 }).toBeGreaterThan(0);
    const nav = await holdLoginNavigation(page);
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expectMarkStaysClearedAfterProfilesResponse(page, hold, USER_ID);
    nav.release();
    await expect(page).toHaveURL(/\/dang-nhap$/);
    expect(await getMark(page, USER_ID)).toBeNull();
  });

  test("(e3) xóa tài khoản khi request profiles còn bay: dấu vẫn null sau khi xong", async ({ page }) => {
    await mockLoggedInBackend(page, true);
    await loginAndWaitHome(page);
    await setMark(page, USER_ID);
    const hold = await holdGuardProfiles(page);
    await page.goto("/");
    await expect(homeContent(page)).toBeVisible({ timeout: 10_000 });
    await page.getByRole("link", { name: "Cài đặt" }).click();
    await expect(page.getByLabel("Thẻ mới mỗi ngày")).toBeVisible();
    await expect.poll(hold.hits, { timeout: 10_000 }).toBeGreaterThan(0);
    await page.route("**/api/account/delete", (route) => route.fulfill({ status: 200, json: { ok: true } }));
    // delete-account xóa dấu TRƯỚC signOut: giữ phản hồi logout để mở cửa sổ giữa clearLocalData và SIGNED_OUT.
    let releaseLogout!: () => void;
    const logoutGate = new Promise<void>((r) => (releaseLogout = r));
    await page.route("**/auth/v1/logout**", async (route) => {
      await logoutGate;
      await route.fulfill({ status: 204, body: "" });
    });
    await page.getByRole("button", { name: "Xóa tài khoản" }).click();
    const dialog = page.getByRole("dialog", { name: "Xóa tài khoản?" });
    await dialog.getByLabel("Nhập lại mật khẩu").fill("abc");
    await dialog.getByRole("button", { name: "Xóa vĩnh viễn" }).click();
    // clearLocalData đã chạy (dấu null), signOut còn treo. Profiles về trong cửa sổ này sẽ ghi lại dấu
    // (chưa có SIGNED_OUT nên chưa hủy); SIGNED_OUT sau đó phải xóa lại.
    await expect.poll(() => getMark(page, USER_ID), { timeout: 10_000 }).toBeNull();
    hold.release();
    await expect.poll(hold.responded, { timeout: 10_000 }).toBeGreaterThanOrEqual(hold.hits());
    await page.waitForTimeout(500);
    releaseLogout();
    await expect(page).toHaveURL(/\/dang-nhap\?da-xoa=1$/);
    expect(await getMark(page, USER_ID)).toBeNull();
  });

  test("(g) đổi tài khoản: B chưa khởi đầu không thấy nội dung, sang /khoi-dau, không có dấu B", async ({ page }) => {
    await mockLoggedInBackend(page, true);
    await loginAndWaitHome(page);
    await expect.poll(() => getMark(page, USER_ID), { timeout: 10_000 }).toBe("1");
    await page.getByRole("link", { name: "Cài đặt" }).click();
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page).toHaveURL(/\/dang-nhap$/);
    expect(await getMark(page, USER_ID)).toBeNull();

    // Tài khoản B: id khác, chưa khởi đầu (route đăng ký sau được ưu tiên hơn route của mockLoggedInBackend).
    await page.route("**/auth/v1/token**", (route) => route.fulfill({ json: sessionFor(OTHER_ID) }));
    await page.route("**/rest/v1/profiles**", (route) =>
      route.fulfill({
        contentType: "application/vnd.pgrst.object+json",
        body: JSON.stringify({ level: "N5", knows_kana: false, new_per_day: 10, review_limit: 100, exam_date: null, onboarded_at: null }),
      }),
    );
    const hold = await holdProfiles(page);
    await fillLogin(page);
    await expect.poll(hold.hits, { timeout: 15_000 }).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    await expect(homeContent(page)).toHaveCount(0);
    hold.release();
    await expect(page).toHaveURL(/\/khoi-dau$/, { timeout: 15_000 });
    await expect(homeContent(page)).toHaveCount(0);
    expect(await getMark(page, OTHER_ID)).toBeNull();
    expect(await getMark(page, USER_ID)).toBeNull();
  });

  test("(j) đổi trang trong app: guard không kiểm lại hồ sơ mỗi lần (một request profiles của guard)", async ({ page }) => {
    await mockLoggedInBackend(page, true);
    await loginAndWaitHome(page);
    // URL đã là "/" nhưng guard của trang vừa đăng nhập có thể chưa gửi request profiles (hoặc còn bay). Dấu chỉ được
    // ghi sau khi guard nhận phản hồi, nên chờ dấu rồi mới đếm; không thì request muộn đó bị tính vào lần tải lại.
    await expect.poll(() => getMark(page, USER_ID), { timeout: 15_000 }).toBe("1");
    let guardHits = 0;
    page.on("request", (r) => {
      if (r.url().includes("/rest/v1/profiles") && r.url().includes("select=onboarded_at")) guardHits++;
    });
    await page.goto("/");
    await expect(homeContent(page)).toBeVisible({ timeout: 10_000 });
    await expect.poll(() => guardHits, { timeout: 10_000 }).toBe(1);
    // Điều hướng phía client qua thanh điều hướng (không tải lại trang).
    for (const href of ["/cai-dat", "/", "/kana"]) {
      await page.locator(`a[href="${href}"]:visible`).first().click();
      await expect(page).toHaveURL(new RegExp(`${href === "/" ? "/$" : href + "$"}`), { timeout: 15_000 });
      await page.waitForTimeout(400);
    }
    expect(guardHits).toBe(1);
  });

  test("(f) phiên hết hạn, refresh thất bại, dù có dấu: không hiện nội dung, về trang giới thiệu", async ({ page }) => {
    // Khi máy chủ không tới được Supabase (CI dùng host giả), proxy thử làm mới phiên nhiều lần trước khi trả trang.
    test.setTimeout(120_000);
    await mockLoggedInBackend(page, true);
    await loginAndWaitHome(page);
    await setMark(page, USER_ID);
    // Phiên trong cookie đã hết hạn và refresh thất bại (trên main: proxy phía máy chủ làm mới thất bại, trang vẫn về /gioi-thieu, không hiện nội dung).
    const ctx = page.context();
    const cookie = (await ctx.cookies()).find((c) => /auth-token$/.test(c.name));
    expect(cookie).toBeTruthy();
    const session = JSON.parse(Buffer.from(cookie!.value.replace(/^base64-/, ""), "base64url").toString("utf8"));
    session.expires_at = 1;
    await ctx.addCookies([{ ...cookie!, value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}` }]);
    await page.route("**/auth/v1/token**", (route) => {
      return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "invalid_grant", error_description: "Refresh Token Not Found" }) });
    });
    await page.goto("/");
    await expect(page).toHaveURL(/\/gioi-thieu$/, { timeout: 60_000 });
    await expect(homeContent(page)).toHaveCount(0);
  });
});

/**
 * Hồ sơ theo người dùng (đọc sub từ Authorization): X có new_per_day 10, Y có 25. Ghi lại user_id mà
 * mỗi request profiles nhắm tới và sub của token gửi kèm.
 */
async function routeProfilesByUser(page: Page) {
  const seen: { sub: string; userFilter: string | null }[] = [];
  await page.route("**/rest/v1/profiles**", (route) => {
    const req = route.request();
    const token = (req.headers()["authorization"] ?? "").replace(/^Bearer /, "");
    let sub = "";
    try {
      sub = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")).sub;
    } catch {
      /* khóa anon: không có sub */
    }
    seen.push({ sub, userFilter: new URL(req.url()).searchParams.get("user_id") });
    const row = {
      level: "N5",
      knows_kana: false,
      new_per_day: sub === OTHER_ID ? 25 : 10,
      review_limit: 100,
      exam_date: null,
      onboarded_at: "2026-11-18T00:00:00Z",
    };
    const single = (req.headers()["accept"] ?? "").includes("vnd.pgrst.object");
    return route.fulfill({
      contentType: single ? "application/vnd.pgrst.object+json" : "application/json",
      body: JSON.stringify(single ? row : [row]),
    });
  });
  return seen;
}

/** Request hồ sơ cuối cùng của tab A: token của Y, và request có lọc user_id (guard) nhắm tới Y. */
function expectLastProfileRequestsAreY(seen: { sub: string; userFilter: string | null }[]) {
  expect(seen.at(-1)!.sub).toBe(OTHER_ID);
  const filtered = seen.filter((r) => r.userFilter !== null);
  expect(filtered.at(-1)!.userFilter).toBe(`eq.${OTHER_ID}`);
  expect(filtered.at(-1)!.sub).toBe(OTHER_ID);
}

/** Tab A phải tải cứng về trang chính (guard chạy lại cho Y), rồi Cài đặt hiện hồ sơ của Y. */
async function expectReloadedAsY(page: Page) {
  await expect(page).toHaveURL(/\/$/, { timeout: 15_000 });
  await expect(homeContent(page)).toBeVisible({ timeout: 15_000 });
  await page.getByRole("link", { name: "Cài đặt" }).click();
  await expect(page.getByLabel("Thẻ mới mỗi ngày")).toHaveValue("25", { timeout: 15_000 });
}

test.describe("AuthGuard: tab khác đổi tài khoản", () => {
  async function setupTwoTabs(page: Page, opts: { noBroadcast?: boolean } = {}) {
    const ctx = page.context();
    if (opts.noBroadcast) {
      // Giả lập trình duyệt không phát sự kiện auth giữa các tab: chỉ còn nhánh visibilitychange/focus.
      await page.addInitScript(() => {
        Object.defineProperty(window, "BroadcastChannel", { value: undefined, configurable: true });
      });
    }
    await mockLoggedInBackend(page, true);
    const seenA = await routeProfilesByUser(page);
    await loginAndWaitHome(page);
    await page.goto("/cai-dat");
    await expect(page.getByLabel("Thẻ mới mỗi ngày")).toHaveValue("10", { timeout: 15_000 });

    const pageB = await ctx.newPage();
    await mockLoggedInBackend(pageB, true);
    await routeProfilesByUser(pageB);
    await pageB.route("**/auth/v1/token**", (route) => route.fulfill({ json: sessionFor(OTHER_ID) }));
    await loginAndWaitHome(pageB);
    return { pageB, seenA };
  }

  test("(h) tab B đăng nhập Y: tab A tải lại và hiện dữ liệu của Y, không còn của X", async ({ page }) => {
    const { pageB, seenA } = await setupTwoTabs(page);
    await page.bringToFront();
    await expectReloadedAsY(page);
    expectLastProfileRequestsAreY(seenA);
    await pageB.close();
  });

  test("(i) trình duyệt không phát sự kiện: visibilitychange phát hiện đổi tài khoản", async ({ page }) => {
    const { pageB, seenA } = await setupTwoTabs(page, { noBroadcast: true });
    await page.bringToFront();
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expectReloadedAsY(page);
    expectLastProfileRequestsAreY(seenA);
    await pageB.close();
  });
});
