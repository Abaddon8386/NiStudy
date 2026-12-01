import { expect, test } from "@playwright/test";

// Cờ được nhúng lúc build: chạy cùng giá trị với lúc `pnpm build` (CI đặt "1").
const ENABLED = process.env.NEXT_PUBLIC_AUTH_GOOGLE === "1";
const GOOGLE = { name: "Tiếp tục với Google" };

test.describe("đăng nhập nhanh bằng Google", () => {
  for (const path of ["/dang-nhap", "/dang-ky"]) {
    test(`${path}: nút ${ENABLED ? "hiện, đặt trên form email" : "ẩn vì chưa bật cờ"}`, async ({ page }) => {
      await page.goto(path);
      const btn = page.getByRole("button", GOOGLE);
      if (!ENABLED) {
        await expect(btn).toHaveCount(0);
        await expect(page.getByText("hoặc dùng email")).toHaveCount(0);
        return;
      }
      await expect(btn).toBeVisible();
      const b = (await btn.boundingBox())!;
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect((await page.getByLabel("Email").boundingBox())!.y).toBeGreaterThan(b.y);
      await expect(page.getByText("hoặc dùng email")).toBeVisible();
      await expect(btn.locator("svg")).toHaveAttribute("aria-hidden", "true");
    });
  }

  test("bấm nút gọi /auth/v1/authorize?provider=google, quay về /auth/confirm?luong=google", async ({ page }) => {
    test.skip(!ENABLED, "cờ NEXT_PUBLIC_AUTH_GOOGLE chưa bật trong bản build này");
    const seen: string[] = [];
    await page.route("**/auth/v1/authorize**", (route) => {
      seen.push(route.request().url());
      return route.fulfill({ contentType: "text/html", body: "<title>mock</title>" });
    });
    await page.goto("/dang-nhap");
    await page.getByRole("button", GOOGLE).click();
    await expect.poll(() => seen.length).toBe(1);
    const url = new URL(seen[0]);
    expect(url.searchParams.get("provider")).toBe("google");
    expect(url.searchParams.get("redirect_to")).toMatch(/\/auth\/confirm\?luong=google$/);
    expect(url.searchParams.get("code_challenge")).toBeTruthy(); // PKCE
  });

  test("lỗi từ nhà cung cấp: thông báo tiếng Việt, không in lại error_description", async ({ page }) => {
    const alert = page.locator("main").getByRole("alert");
    await page.goto("/dang-nhap?loi=google-huy");
    await expect(alert).toContainText("Bạn đã hủy đăng nhập bằng Google");
    await page.goto("/dang-nhap?error=access_denied&error_description=<b>boom</b>");
    await expect(alert).toContainText("Bạn đã hủy đăng nhập bằng Google");
    await page.goto("/dang-nhap?error=server_error&error_description=Secret+detail");
    await expect(alert).toContainText("Chưa đăng nhập được bằng Google");
    await expect(page.locator("main")).not.toContainText("Secret detail");
  });

  test("/auth/confirm?luong=google lỗi: về đăng nhập với thông báo Google", async ({ page }) => {
    await page.goto("/auth/confirm?luong=google&error=access_denied&error_description=x");
    await expect(page).toHaveURL(/\/dang-nhap\?loi=google-huy$/);
    await expect(page.locator("main").getByRole("alert")).toContainText("hủy đăng nhập bằng Google");
    await page.goto("/auth/confirm?luong=google&code=bad&next=https://evil.example");
    // code sai: trao đổi thất bại -> về đăng nhập (không đi theo next).
    await expect(page).toHaveURL(/\/dang-nhap\?loi=google$/);
    await expect(page.locator("main").getByRole("alert")).toContainText("Chưa đăng nhập được bằng Google");
  });
});

test.describe("đăng nhập nhanh (dev) không có trên bản build", () => {
  test("/dang-nhap không có nút, POST /api/dev/login trả 404", async ({ page, request, baseURL }) => {
    await page.goto("/dang-nhap");
    await expect(page.getByRole("button", { name: "Đăng nhập" }).first()).toBeVisible();
    await expect(page.getByText("Đăng nhập nhanh")).toHaveCount(0);
    const res = await request.post("/api/dev/login", {
      headers: { "Content-Type": "application/json", Origin: baseURL! },
      data: {},
    });
    expect(res.status()).toBe(404);
  });
});
