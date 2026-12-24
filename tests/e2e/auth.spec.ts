import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { loginAndWaitHome, loginAndWaitOnboarding, loginViaForm, mockLoggedInBackend } from "./helpers";

const AUTH_URL = "**/auth/v1/**";
const RATE_LIMITED = { status: 429, json: { code: 429, error_code: "over_request_rate_limit", msg: "rate" } };

async function fillSignUp(page: Page, password: string) {
  await page.goto("/dang-ky");
  await page.getByLabel("Email").fill("moi@example.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
}

test.describe("đăng ký", () => {
  test("mật khẩu 7 ký tự bị từ chối, không gửi request", async ({ page }) => {
    let calls = 0;
    await page.route(AUTH_URL, (route) => {
      calls++;
      return route.abort();
    });
    await fillSignUp(page, "1234567");
    await expect(page.locator("main").getByRole("alert")).toHaveText("Mật khẩu cần tối thiểu 8 ký tự");
    await expect(page).toHaveURL(/\/dang-ky$/);
    expect(calls).toBe(0);
  });

  test("email mới và email đã tồn tại đều dẫn tới cùng thông báo (FR-01)", async ({ page }) => {
    await page.route(AUTH_URL, (route) =>
      route.fulfill({
        json: { id: "00000000-0000-4000-8000-000000000002", aud: "authenticated", email: "moi@example.test", identities: [{}] },
      }),
    );
    await fillSignUp(page, "12345678");
    await expect(page).toHaveURL(/\/kiem-tra-hop-thu$/, { timeout: 15_000 });
    expect(page.url()).not.toContain("example.test");
    const created = await page.locator("main").innerText();

    await page.unroute(AUTH_URL);
    await page.route(AUTH_URL, (route) =>
      route.fulfill({ status: 422, json: { code: 422, error_code: "user_already_exists", msg: "User already registered" } }),
    );
    await fillSignUp(page, "12345678");
    await expect(page).toHaveURL(/\/kiem-tra-hop-thu$/, { timeout: 15_000 });
    expect(await page.locator("main").innerText()).toBe(created);
  });

  test("rate limit hiện thông báo quá nhanh", async ({ page }) => {
    await page.route(AUTH_URL, (route) => route.fulfill(RATE_LIMITED));
    await fillSignUp(page, "12345678");
    await expect(page.locator("main").getByRole("alert")).toHaveText("Bạn thao tác quá nhanh. Hãy thử lại sau ít phút.");
  });
});

test.describe("đăng nhập", () => {
  for (const code of ["invalid_credentials", "email_not_confirmed"]) {
    test(`${code}: cùng một câu lỗi và liên kết gợi ý`, async ({ page }) => {
      await page.route(AUTH_URL, (route) => route.fulfill({ status: 400, json: { code: 400, error_code: code, msg: code } }));
      await loginViaForm(page);
      await expect(page.locator("main").getByRole("alert")).toHaveText("Email hoặc mật khẩu không đúng.");
      await expect(page.getByRole("link", { name: "Chưa nhận email xác nhận?" })).toHaveAttribute("href", "/kiem-tra-hop-thu");
      await expect(page.getByRole("link", { name: "Quên mật khẩu?" })).toHaveAttribute("href", "/quen-mat-khau");
    });
  }

  test("rate limit hiện thông báo quá nhanh", async ({ page }) => {
    await page.route(AUTH_URL, (route) => route.fulfill(RATE_LIMITED));
    await loginViaForm(page);
    await expect(page.locator("main").getByRole("alert")).toHaveText("Bạn thao tác quá nhanh. Hãy thử lại sau ít phút.");
  });

  test("thành công vào trang chính; đăng xuất về trang đăng nhập và bị chặn lại", async ({ page }) => {
    await mockLoggedInBackend(page);
    await loginAndWaitHome(page);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("link", { name: "Bắt đầu ôn" })).toBeVisible();

    await page.getByRole("link", { name: "Cài đặt" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Cài đặt" })).toBeVisible();
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page).toHaveURL(/\/dang-nhap$/);

    // Đã đăng xuất: trang chính đưa khách tới trang giới thiệu.
    await page.goto("/");
    await expect(page).toHaveURL(/\/gioi-thieu$/);
  });

  test("chưa khởi đầu (onboarded_at null) thì chuyển sang /khoi-dau", async ({ page }) => {
    await mockLoggedInBackend(page, false);
    await loginAndWaitOnboarding(page);
    await expect(page).toHaveURL(/\/khoi-dau$/);
    await expect(page.getByRole("heading", { level: 1, name: "Khởi đầu" })).toBeVisible();
  });
});

test.describe("quên mật khẩu và gửi lại", () => {
  test("quên mật khẩu: cùng thông báo dù lỗi gì", async ({ page }) => {
    await page.route(AUTH_URL, (route) => route.fulfill({ status: 500, json: { msg: "boom" } }));
    await page.goto("/quen-mat-khau");
    await page.getByLabel("Email").fill("a@example.test");
    await page.getByRole("button", { name: "Gửi liên kết" }).click();
    await expect(page.getByRole("status")).toContainText("Nếu email này có tài khoản");
  });

  test("gửi lại email xác nhận: thông báo trung tính", async ({ page }) => {
    await page.route(AUTH_URL, (route) => route.fulfill({ status: 500, json: { msg: "boom" } }));
    await page.goto("/kiem-tra-hop-thu");
    await page.getByLabel("Email").fill("a@example.test");
    await page.getByRole("button", { name: "Gửi lại email" }).click();
    await expect(page.getByRole("status")).toContainText("Nếu email này đăng ký được");
  });

  test("đặt lại mật khẩu không có phiên: báo liên kết hết hạn", async ({ page }) => {
    await page.goto("/dat-lai-mat-khau");
    await expect(page.locator("main").getByRole("alert")).toContainText("hết hạn");
    await expect(page.getByRole("link", { name: /Gửi lại liên kết/ })).toBeVisible();
  });
});

test.describe("/auth/confirm", () => {
  test("xác nhận email lỗi: về đăng nhập kèm câu hướng dẫn", async ({ page }) => {
    const queries = [
      "",
      "?token_hash=abc&type=magiclink&next=https://evil.example",
      "?type=email",
      "?error=access_denied&error_code=otp_expired",
    ];
    for (const q of queries) {
      await page.goto(`/auth/confirm${q}`);
      await expect(page).toHaveURL(/\/dang-nhap\?loi=xac-nhan$/);
      await expect(page.locator("main").getByRole("alert")).toContainText(
        "Email của bạn có thể đã được xác nhận. Hãy đăng nhập bằng mật khẩu. Nếu chưa vào được, hãy gửi lại email xác nhận và mở liên kết bằng chính trình duyệt đã dùng để đăng ký.",
      );
      await expect(page.getByRole("link", { name: "Gửi lại email xác nhận" })).toHaveAttribute("href", "/kiem-tra-hop-thu");
    }
  });

  test("đặt lại mật khẩu lỗi: báo liên kết hết hạn, có liên kết quên mật khẩu", async ({ page }) => {
    await page.goto("/auth/confirm?luong=dat-lai&error_code=otp_expired");
    await expect(page).toHaveURL(/\/dang-nhap\?loi=lien-ket-het-han$/);
    await expect(page.locator("main").getByRole("alert")).toContainText("hết hạn");
    await expect(page.getByRole("link", { name: "Quên mật khẩu", exact: true })).toHaveAttribute("href", "/quen-mat-khau");
  });
});

test.describe("trang trung gian /xac-nhan-email (chống trình quét link)", () => {
  const SIGNUP = "token_hash=abc123&type=email";
  const RECOVERY = "luong=dat-lai&token_hash=abc123&type=recovery";

  test("GET liên kết email chỉ chuyển hướng 303, chưa verify (không tới đích đăng nhập/lỗi)", async ({ request }) => {
    for (const [q, expected] of [
      [SIGNUP, "/xac-nhan-email?token_hash=abc123&type=email"],
      [`${RECOVERY}&next=https://evil.example`, "/xac-nhan-email?token_hash=abc123&type=recovery&luong=dat-lai"],
    ]) {
      const res = await request.get(`/auth/confirm?${q}`, { maxRedirects: 0 });
      expect(res.status()).toBe(303);
      expect(new URL(res.headers()["location"]).pathname + new URL(res.headers()["location"]).search).toBe(expected);
    }
  });

  // Server-side verifyOtp không chặn được bằng page.route (và không được gọi Supabase thật): chặn POST ở trình duyệt,
  // kiểm form gửi đúng trường; đích sau verify do unit test route.test.ts phủ.
  async function expectFormPost(page: Page, buttonName: string, fields: Record<string, string>) {
    let posted: { body: string; origin?: string } | null = null;
    await page.route("**/auth/confirm", (route) => {
      const req = route.request();
      if (req.method() !== "POST") return route.continue();
      posted = { body: req.postData() ?? "", origin: req.headers()["origin"] };
      return route.fulfill({ status: 303, headers: { location: "/dang-nhap?loi=xac-nhan" } });
    });
    await page.getByRole("button", { name: buttonName }).click();
    await expect(page).toHaveURL(/\/dang-nhap\?loi=xac-nhan$/);
    const sent = posted as { body: string; origin?: string } | null;
    expect(Object.fromEntries(new URLSearchParams(sent?.body))).toEqual(fields);
    expect(sent?.origin).toBe("http://localhost:3100");
  }

  test("đăng ký: trang có nút, noindex; chỉ bấm nút mới gửi POST", async ({ page }) => {
    await page.goto(`/auth/confirm?${SIGNUP}`);
    await expect(page).toHaveURL(/\/xac-nhan-email\?token_hash=abc123&type=email$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Xác nhận email");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute("content", "same-origin");
    await expectFormPost(page, "Xác nhận và bắt đầu", { token_hash: "abc123", type: "email" });
  });

  test("recovery: nút riêng, form mang luong=dat-lai", async ({ page }) => {
    await page.goto(`/auth/confirm?${RECOVERY}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Đặt lại mật khẩu");
    await expectFormPost(page, "Tiếp tục đặt mật khẩu mới", { token_hash: "abc123", type: "recovery", luong: "dat-lai" });
  });

  test("tắt JavaScript: form POST vẫn gửi được", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`/auth/confirm?${SIGNUP}`);
    await expectFormPost(page, "Xác nhận và bắt đầu", { token_hash: "abc123", type: "email" });
    await ctx.close();
  });

  test("tham số thiếu/sai: báo liên kết không hợp lệ, có đường về đăng nhập", async ({ page }) => {
    for (const q of ["", "?token_hash=abc", "?type=email", "?token_hash=abc&type=magiclink"]) {
      await page.goto(`/xac-nhan-email${q}`);
      await expect(page.locator("main").getByRole("alert")).toContainText("thiếu thông tin");
      await expect(page.getByRole("button", { name: /Xác nhận|Tiếp tục/ })).toHaveCount(0);
      await expect(page.getByRole("link", { name: /Về đăng nhập/ })).toHaveAttribute("href", "/dang-nhap");
    }
  });

  test("POST sai hoặc thiếu Origin: 403", async ({ request }) => {
    const form = { token_hash: "abc123", type: "email" };
    expect((await request.post("/auth/confirm", { form, maxRedirects: 0 })).status()).toBe(403);
    expect((await request.post("/auth/confirm", { form, headers: { origin: "https://evil.example" }, maxRedirects: 0 })).status()).toBe(403);
  });

  for (const width of [375, 1280]) {
    for (const q of [SIGNUP, RECOVERY]) {
      test(`axe, nút >= 44px, không tràn ngang @${width}px (${q.includes("recovery") ? "recovery" : "đăng ký"})`, async ({ page }) => {
        await page.setViewportSize({ width, height: width === 375 ? 812 : 800 });
        await page.goto(`/auth/confirm?${q}`);
        const button = page.locator("form button[type=submit]");
        await expect(button).toBeVisible();
        await page.waitForTimeout(800);
        const box = await button.boundingBox();
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      });
    }
  }
});

test.describe("chặn trang cần đăng nhập", () => {
  test("chưa đăng nhập mở / thì tới trang giới thiệu", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/gioi-thieu$/);
  });
  for (const path of ["/cai-dat", "/khoi-dau"]) {
    test(`chưa đăng nhập mở ${path} bị đưa về /dang-nhap`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/dang-nhap$/);
    });
  }
});

test.describe("accessibility (axe)", () => {
  for (const width of [375, 1280]) {
    for (const path of ["/dang-ky", "/dang-nhap", "/dang-nhap?loi=google", "/quen-mat-khau", "/kiem-tra-hop-thu"]) {
      test(`${path} @${width}px: không vi phạm WCAG A/AA, không tràn ngang`, async ({ page }) => {
        await page.setViewportSize({ width, height: width === 375 ? 812 : 800 });
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await page.waitForTimeout(800); // chờ hiệu ứng vào trang (≈550ms) để axe đo tương phản đúng
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      });
    }
  }
});

test.describe("ô mật khẩu", () => {
  test("nút mắt: nhãn đọc được, vùng bấm 44px, bật/tắt hiện mật khẩu", async ({ page }) => {
    await page.goto("/dang-nhap");
    const input = page.getByLabel("Mật khẩu", { exact: true });
    const eye = page.getByRole("button", { name: "Hiện mật khẩu" });
    const box = (await eye.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await input.fill("bi-mat-1234");
    await expect(input).toHaveAttribute("type", "password");
    await eye.click();
    await expect(input).toHaveAttribute("type", "text");
    await expect(eye).toHaveAttribute("aria-pressed", "true");
    await eye.click();
    await expect(input).toHaveAttribute("type", "password");
  });
});

test.describe("NFR-14: gửi form trước khi JS chạy không đưa dữ liệu lên URL", () => {
  test.use({ javaScriptEnabled: false });

  const cases = [
    { path: "/dang-ky", fields: [["Email", "moi@example.test"], ["Mật khẩu", "bi-mat-1234"]], button: "Tạo tài khoản" },
    { path: "/dang-nhap", fields: [["Email", "moi@example.test"], ["Mật khẩu", "bi-mat-1234"]], button: "Đăng nhập" },
    { path: "/quen-mat-khau", fields: [["Email", "moi@example.test"]], button: /Gửi/ },
    { path: "/kiem-tra-hop-thu", fields: [["Email", "moi@example.test"]], button: "Gửi lại email" },
  ] as const;

  for (const c of cases) {
    test(`${c.path}: bấm gửi khi tắt JS, URL không chứa email/mật khẩu`, async ({ page }) => {
      await page.goto(c.path);
      for (const [label, value] of c.fields) {
        const field = page.getByLabel(label, { exact: true });
        if (!(await field.count())) test.skip(true, `${c.path}: form chưa có trong HTML tĩnh`);
        await field.fill(value);
      }
      await page.getByRole("button", { name: c.button }).click();
      await page.waitForLoadState("load");
      const url = page.url();
      expect(url).not.toContain("password");
      expect(url).not.toContain("email=");
      expect(url).not.toContain("example.test");
      expect(url).not.toContain("bi-mat");
    });
  }
});

test("đăng nhập: khoảng nhãn-ô của Email và Mật khẩu bằng nhau (liên kết Quên mật khẩu vẫn 44px)", async ({ page }) => {
  await page.goto("/dang-nhap");
  const email = page.getByLabel("Email");
  const pw = page.getByLabel("Mật khẩu", { exact: true });
  await expect(pw).toBeVisible();
  // Đo khi font đã nạp và hiệu ứng trồi đã xong: nếu không, hai ô đo ở hai thời điểm khác nhau có thể lệch vài px.
  await page.evaluate(async () => {
    await document.fonts.ready;
    const finite = document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity);
    await Promise.all(finite.map((a) => a.finished.catch(() => undefined)));
  });
  const gap = async (input: ReturnType<Page["locator"]>, name: string) => {
    const label = page.getByText(name, { exact: true }).first();
    const l = (await label.boundingBox())!;
    const i = (await input.boundingBox())!;
    return Math.round(i.y - (l.y + l.height));
  };
  expect(Math.abs((await gap(email, "Email")) - (await gap(pw, "Mật khẩu")))).toBeLessThanOrEqual(2) // trước khi sửa lệch ~13px; 2px là sai số làm tròn/nạp font;
  const link = (await page.getByRole("link", { name: "Quên mật khẩu?" }).boundingBox())!;
  expect(link.height).toBeGreaterThanOrEqual(44);
});
