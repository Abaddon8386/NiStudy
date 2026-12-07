import { beforeEach, describe, expect, it, vi } from "vitest";

const verifyOtp = vi.fn();
const exchangeCodeForSession = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { verifyOtp, exchangeCodeForSession } }),
}));

import { GET, POST } from "./route";

const ORIGIN = "http://localhost:3100";
const post = (fields: Record<string, string>, origin: string | null = ORIGIN) => {
  const body = new URLSearchParams(fields);
  return POST(
    new Request(`${ORIGIN}/auth/confirm`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", ...(origin ? { origin } : {}) },
      body,
    }) as never,
  );
};
const loc = (r: Response) => new URL(r.headers.get("location") ?? "", ORIGIN).pathname + new URL(r.headers.get("location") ?? "", ORIGIN).search;

beforeEach(() => {
  verifyOtp.mockReset();
  exchangeCodeForSession.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("GET /auth/confirm", () => {
  it("liên kết token_hash chuyển sang trang trung gian và KHÔNG verify", async () => {
    const { NextRequest } = await import("next/server");
    const res = await GET(new NextRequest(`${ORIGIN}/auth/confirm?luong=dat-lai&token_hash=h&type=recovery&x=1`));
    expect(res.status).toBe(303);
    expect(loc(res)).toBe("/xac-nhan-email?token_hash=h&type=recovery&luong=dat-lai");
    expect(verifyOtp).not.toHaveBeenCalled();
  });
  it("nhánh code vẫn đổi phiên ngay", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    const { NextRequest } = await import("next/server");
    const res = await GET(new NextRequest(`${ORIGIN}/auth/confirm?code=abc&luong=google`));
    expect(exchangeCodeForSession).toHaveBeenCalledWith("abc");
    expect(loc(res)).toBe("/");
  });
});

describe("POST /auth/confirm", () => {
  it("sai hoặc thiếu Origin: 403, không verify", async () => {
    expect((await post({ token_hash: "h", type: "email" }, "https://evil.test")).status).toBe(403);
    expect((await post({ token_hash: "h", type: "email" }, null)).status).toBe(403);
    expect(verifyOtp).not.toHaveBeenCalled();
  });
  it("đăng ký thành công -> /khoi-dau (303)", async () => {
    verifyOtp.mockResolvedValue({ error: null });
    const res = await post({ token_hash: "h", type: "email" });
    expect(verifyOtp).toHaveBeenCalledWith({ type: "email", token_hash: "h" });
    expect(res.status).toBe(303);
    expect(loc(res)).toBe("/khoi-dau");
  });
  it("recovery thành công -> /dat-lai-mat-khau", async () => {
    verifyOtp.mockResolvedValue({ error: null });
    expect(loc(await post({ token_hash: "h", type: "recovery", luong: "dat-lai" }))).toBe("/dat-lai-mat-khau");
  });
  it("verify lỗi -> trang lỗi tương ứng", async () => {
    verifyOtp.mockResolvedValue({ error: { code: "otp_expired", name: "AuthApiError", status: 403 } });
    expect(loc(await post({ token_hash: "h", type: "email" }))).toBe("/dang-nhap?loi=xac-nhan");
    expect(loc(await post({ token_hash: "h", type: "recovery" }))).toBe("/dang-nhap?loi=lien-ket-het-han");
  });
  it("ngoại lệ -> trang lỗi, không ném", async () => {
    verifyOtp.mockRejectedValue(new Error("boom"));
    expect(loc(await post({ token_hash: "h", type: "email" }))).toBe("/dang-nhap?loi=xac-nhan");
  });
  it("thiếu tham số hoặc dùng code: không verify, về trang lỗi", async () => {
    expect(loc(await post({ type: "email" }))).toBe("/dang-nhap?loi=xac-nhan");
    expect(loc(await post({ code: "abc" }))).toBe("/dang-nhap?loi=xac-nhan");
    expect(verifyOtp).not.toHaveBeenCalled();
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });
});
