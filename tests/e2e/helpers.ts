import { expect, type Page } from "@playwright/test";

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");

/** Phiên giả (JWT không ký) để thử guard; KHÔNG gọi Supabase thật. */
function fakeSession() {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const user = {
    id: "00000000-0000-4000-8000-000000000001",
    aud: "authenticated",
    role: "authenticated",
    email: "hoc@example.test",
    app_metadata: {},
    user_metadata: {},
    created_at: "2026-11-18T00:00:00Z",
  };
  const access_token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, role: "authenticated", exp })}.sig`;
  return { access_token, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "fake-refresh", user };
}

export interface MockBackend {
  /** Body JSON của mọi PATCH gửi tới profiles. */
  patches: Record<string, unknown>[];
  /** Hàng profile hiện tại (PATCH cập nhật vào đây). */
  row: Record<string, unknown>;
  /** true: PATCH trả lỗi mạng. */
  failPatch: boolean;
}

/** Chặn Supabase Auth và profiles bằng phản hồi giả: đăng nhập thành công, profile theo `onboarded`. */
export async function mockLoggedInBackend(page: Page, onboarded = true): Promise<MockBackend> {
  const state: MockBackend = {
    patches: [],
    failPatch: false,
    row: {
      level: "N5",
      knows_kana: false,
      new_per_day: 10,
      review_limit: 100,
      exam_date: null,
      onboarded_at: onboarded ? "2026-11-18T00:00:00Z" : null,
    },
  };
  await page.route("**/auth/v1/**", (route) => {
    const url = route.request().url();
    if (url.includes("/token")) return route.fulfill({ json: fakeSession() });
    if (url.includes("/logout")) return route.fulfill({ status: 204, body: "" });
    return route.fulfill({ status: 404, json: { error_code: "not_found", msg: "mock" } });
  });
  await page.route("**/rest/v1/profiles**", (route) => {
    const req = route.request();
    if (req.method() === "PATCH") {
      if (state.failPatch) return route.abort("failed");
      const body = JSON.parse(req.postData() ?? "{}") as Record<string, unknown>;
      state.patches.push(body);
      Object.assign(state.row, body);
      // Client gọi .select("user_id") sau update: trả lại dòng đã sửa như PostgREST.
      return route.fulfill({ contentType: "application/json", body: JSON.stringify([{ user_id: "u" }]) });
    }
    const single = (req.headers()["accept"] ?? "").includes("vnd.pgrst.object");
    return route.fulfill({
      contentType: single ? "application/vnd.pgrst.object+json" : "application/json",
      body: JSON.stringify(single ? state.row : [state.row]),
    });
  });
  return state;
}

export async function loginViaForm(page: Page) {
  await page.goto("/dang-nhap");
  await page.getByLabel("Email").fill("hoc@example.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("matkhau-hop-le");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
}

/**
 * Đăng nhập rồi chờ về trang chính. Timeout 15s riêng cho bước này: khi chạy song song
 * nhiều worker, phản hồi Supabase giả có thể chậm hơn timeout expect mặc định (5s).
 */
export async function loginAndWaitHome(page: Page) {
  await loginViaForm(page);
  await expect(page).toHaveURL(/\/$/, { timeout: 15_000 });
}

/**
 * Đăng nhập (hồ sơ chưa khởi đầu) rồi chờ sang /khoi-dau và tiêu đề hiện. Timeout 15s riêng:
 * khi chạy song song nhiều worker, đăng nhập + AuthGuard có thể chậm hơn expect mặc định (5s).
 */
export async function loginAndWaitOnboarding(page: Page) {
  await loginViaForm(page);
  await expect(page).toHaveURL(/\/khoi-dau$/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { level: 1, name: "Khởi đầu" })).toBeVisible({ timeout: 15_000 });
}

/**
 * Giả lập máy đủ mạnh: app coi ≤4 nhân hoặc ≤4GB là máy yếu và tắt chuyển động nền
 * (GitHub runner có 4 nhân). Dùng cho test kiểm hành vi chuyển động.
 */
export async function emulateCapableDevice(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 8 });
    Object.defineProperty(navigator, "deviceMemory", { get: () => 8 });
  });
}

/** Ghi thẳng bản ghi vào IndexedDB `nihongo` (v2; tự tạo store nếu app chưa mở DB). */
export async function seedLocalDb(
  page: Page,
  rows: { outbox?: { review_id: string; userId: string }[]; session?: string[]; recordings?: { key: string; userId: string }[] },
) {
  await page.evaluate(async (rows) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("nihongo", 2);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains("outbox")) d.createObjectStore("outbox", { keyPath: "review_id" }).createIndex("userId", "userId");
        if (!d.objectStoreNames.contains("session")) d.createObjectStore("session", { keyPath: "userId" });
        if (!d.objectStoreNames.contains("recordings")) d.createObjectStore("recordings", { keyPath: "key" }).createIndex("userId", "userId");
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(["outbox", "session", "recordings"], "readwrite");
      for (const o of rows.outbox ?? []) tx.objectStore("outbox").put(o);
      for (const userId of rows.session ?? []) tx.objectStore("session").put({ userId, savedAt: 1 });
      for (const r of rows.recordings ?? []) tx.objectStore("recordings").put({ ...r, blob: new Blob(["x"]), mimeType: "audio/webm", createdAt: 1, durationMs: 1 });
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  }, rows);
}

/** Khóa bản ghi còn lại trong mỗi store của `nihongo` (null: chưa có DB). */
export async function dumpLocalDb(page: Page) {
  return page.evaluate(async () => {
    const dbs = await indexedDB.databases();
    if (!dbs.some((d) => d.name === "nihongo")) return null;
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open("nihongo");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const keys = (store: string) =>
      new Promise<string[]>((res) => {
        if (!db.objectStoreNames.contains(store)) return res([]);
        const q = db.transaction(store).objectStore(store).getAllKeys();
        q.onsuccess = () => res((q.result as string[]).slice().sort());
      });
    const out = { outbox: await keys("outbox"), session: await keys("session"), recordings: await keys("recordings") };
    db.close();
    return out;
  });
}

/**
 * Vào thẻ đầu của phiên ôn ở /on-tap: bấm "Bắt đầu ôn" ở màn tóm tắt (nếu hiện),
 * rồi chờ nút "Lật thẻ". Phiên khôi phục từ snapshot không có màn tóm tắt nên chỉ chờ thẻ.
 */
export async function beginReview(page: Page) {
  const start = page.getByRole("button", { name: "Bắt đầu ôn" });
  const flip = page.getByRole("button", { name: /Lật thẻ/ });
  await expect(start.or(flip)).toBeVisible();
  if (await start.isVisible()) await start.click();
  await expect(flip).toBeVisible();
}

/**
 * Ca "token hết hạn + không làm mới được" (kiểu offline): lưu HTML của các trang đang đăng nhập (như vỏ
 * service worker đã cache), rồi làm cookie phiên hết hạn và cho `/auth/v1/token` lỗi mạng. Sau đó
 * `page.goto(path)` được phục vụ từ HTML đã lưu (không qua proxy máy chủ), AuthGuard thấy phiên đang
 * làm mới thất bại + đúng một dấu Khởi đầu nên vào chế độ offline và cấp userId. Gọi khi đã đăng nhập
 * và đã có dấu `nihongo:onboarded:<uid>`. RSC/prefetch bị chặn để cookie không bị máy chủ dọn.
 */
export async function expireSessionKeepingShell(page: Page, paths: string[]) {
  const docs = new Map<string, { body: string; contentType: string }>();
  for (const p of paths) {
    const res = await page.request.get(p);
    docs.set(p, { body: await res.text(), contentType: res.headers()["content-type"] ?? "text/html; charset=utf-8" });
  }
  const ctx = page.context();
  const cookie = (await ctx.cookies()).find((c) => /auth-token$/.test(c.name));
  if (!cookie) throw new Error("không có cookie phiên");
  const session = JSON.parse(Buffer.from(cookie.value.replace(/^base64-/, ""), "base64url").toString("utf8"));
  session.expires_at = Math.floor(Date.now() / 1000) - 3600;
  await ctx.addCookies([{ ...cookie, value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}` }]);
  await page.route("**/auth/v1/token**", (route) => route.abort("internetdisconnected"));
  await page.route(
    (u) => u.searchParams.has("_rsc"),
    (route) => route.abort("internetdisconnected"),
  );
  await page.route(
    (u) => docs.has(u.pathname),
    (route) => {
      const req = route.request();
      const doc = docs.get(new URL(req.url()).pathname);
      if (req.resourceType() === "document" && doc) return route.fulfill({ status: 200, ...doc });
      return route.fallback();
    },
  );
}
