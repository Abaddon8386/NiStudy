import { describe, expect, it } from "vitest";
import {
  checkRequestHeaders,
  classifyVerifyError,
  decideDeletion,
  deleteErrorMessage,
  isDeleteConfirmText,
  isRecentSignIn,
  DELETE_STATUS,
  parseDeleteBody,
} from "./validate";

const URL_ = "https://app.example.com/api/account/delete";
const OK_ORIGIN = "https://app.example.com";

describe("checkRequestHeaders", () => {
  it("cho qua cùng origin và JSON (kể cả charset)", () => {
    expect(checkRequestHeaders(URL_, OK_ORIGIN, "application/json")).toBeNull();
    expect(checkRequestHeaders(URL_, OK_ORIGIN, "Application/JSON; charset=utf-8")).toBeNull();
  });
  it("chặn thiếu hoặc lạ Origin", () => {
    expect(checkRequestHeaders(URL_, null, "application/json")).toBe("origin");
    expect(checkRequestHeaders(URL_, "https://evil.example", "application/json")).toBe("origin");
    expect(checkRequestHeaders(URL_, "http://app.example.com", "application/json")).toBe("origin");
    expect(checkRequestHeaders(URL_, "null", "application/json")).toBe("origin");
  });
  it("chặn content-type khác JSON", () => {
    expect(checkRequestHeaders(URL_, OK_ORIGIN, "text/plain")).toBe("content-type");
    expect(checkRequestHeaders(URL_, OK_ORIGIN, null)).toBe("content-type");
    expect(checkRequestHeaders(URL_, OK_ORIGIN, "application/x-www-form-urlencoded")).toBe("content-type");
  });
});

describe("parseDeleteBody", () => {
  it("nhận mật khẩu hợp lệ", () => {
    expect(parseDeleteBody({ password: "x" })).toEqual({ password: "x" });
    expect(parseDeleteBody({ password: "a".repeat(200) })).not.toBeNull();
  });
  it("từ chối body sai", () => {
    const bad: unknown[] = [null, undefined, [], "x", 1, {}, { password: "" }, { password: 1 }, { password: "a".repeat(201) }];
    for (const b of bad) expect(parseDeleteBody(b)).toBeNull();
  });
});

describe("classifyVerifyError và thông báo", () => {
  it("phân loại lỗi xác minh", () => {
    expect(classifyVerifyError({ status: 429 })).toBe("qua-nhanh");
    expect(classifyVerifyError({ code: "over_request_rate_limit" })).toBe("qua-nhanh");
    expect(classifyVerifyError({ status: 400, code: "invalid_credentials" })).toBe("sai-mat-khau");
    expect(classifyVerifyError(null)).toBe("sai-mat-khau");
  });
  it("ánh xạ câu tiếng Việt", () => {
    expect(deleteErrorMessage("sai-mat-khau")).toBe("Mật khẩu không đúng.");
    expect(deleteErrorMessage("qua-nhanh")).toContain("quá nhanh");
    expect(deleteErrorMessage("khong-xoa-duoc")).toContain("Dữ liệu của bạn vẫn còn nguyên");
    expect(deleteErrorMessage(undefined)).toContain("Chưa xóa được");
  });
  it("mã trạng thái", () => {
    expect(DELETE_STATUS["sai-mat-khau"]).toBe(403);
    expect(DELETE_STATUS["chua-dang-nhap"]).toBe(401);
  });
});

describe("parseDeleteBody (password/confirm)", () => {
  it("nhận confirm hoặc cả hai trường, từ chối thiếu cả hai hoặc sai kiểu", () => {
    expect(parseDeleteBody({ confirm: "XÓA" })).toEqual({ confirm: "XÓA" });
    expect(parseDeleteBody({ password: "x", confirm: "XÓA" })).toEqual({ password: "x", confirm: "XÓA" });
    for (const b of [{ confirm: "" }, { confirm: 1 }, { confirm: "a".repeat(21) }, { password: "x", confirm: null }, { other: "x" }]) {
      expect(parseDeleteBody(b)).toBeNull();
    }
  });
});

describe("isDeleteConfirmText", () => {
  it("khớp XÓA (NFC/NFD, khoảng trắng) và XOA; từ chối còn lại", () => {
    expect(isDeleteConfirmText("XÓA")).toBe(true);
    expect(isDeleteConfirmText("  XÓA ")).toBe(true);
    expect(isDeleteConfirmText("XÓA")).toBe(true); // O + dấu sắc rời
    expect(isDeleteConfirmText("XOA")).toBe(true);
    for (const t of ["xóa", "xoa", "XÓ", "XÓAA", "", "DELETE", undefined, 1]) expect(isDeleteConfirmText(t)).toBe(false);
  });
});

describe("isRecentSignIn", () => {
  const now = Date.parse("2026-12-01T10:00:00Z");
  it("biên 10 phút", () => {
    expect(isRecentSignIn("2026-12-01T09:50:00Z", now)).toBe(true); // đúng 10 phút
    expect(isRecentSignIn("2026-12-01T09:49:59Z", now)).toBe(false);
    expect(isRecentSignIn("2026-12-01T09:59:00Z", now)).toBe(true);
  });
  it("thiếu hoặc sai định dạng -> false", () => {
    expect(isRecentSignIn(null, now)).toBe(false);
    expect(isRecentSignIn(undefined, now)).toBe(false);
    expect(isRecentSignIn("không phải ngày", now)).toBe(false);
  });
});

describe("decideDeletion", () => {
  const now = Date.parse("2026-12-01T10:00:00Z");
  const fresh = "2026-12-01T09:58:00Z";
  const stale = "2026-12-01T09:30:00Z";
  const emailUser = { email: "a@b.test", identities: [{ provider: "email" }], last_sign_in_at: stale };
  const googleUser = { email: "a@b.test", identities: [{ provider: "google" }], last_sign_in_at: fresh };

  it("có mật khẩu: cần password, bỏ qua confirm, không cần đăng nhập gần đây", () => {
    expect(decideDeletion(emailUser, { password: "x" }, now)).toEqual({ ok: true, method: "password", email: "a@b.test", password: "x" });
    expect(decideDeletion(emailUser, {}, now)).toEqual({ ok: false, error: "body" });
    expect(decideDeletion(emailUser, { confirm: "XÓA" }, now)).toEqual({ ok: false, error: "body" });
    expect(decideDeletion(emailUser, { password: "x", confirm: "XÓA" }, now)).toMatchObject({ method: "password" });
  });
  it("có cả email lẫn google: vẫn đòi mật khẩu", () => {
    const both = { ...googleUser, identities: [{ provider: "google" }, { provider: "email" }] };
    expect(decideDeletion(both, { confirm: "XÓA" }, now)).toEqual({ ok: false, error: "body" });
    expect(decideDeletion(both, { password: "x" }, now)).toMatchObject({ ok: true, method: "password" });
  });
  it("chỉ OAuth: XÓA + đăng nhập gần đây thì cho xóa", () => {
    expect(decideDeletion(googleUser, { confirm: "XÓA" }, now)).toEqual({ ok: true, method: "confirm" });
    expect(decideDeletion(googleUser, { confirm: "XOA" }, now)).toEqual({ ok: true, method: "confirm" });
  });
  it("chỉ OAuth: sai/thiếu chữ -> sai-xac-nhan; gửi password thay confirm -> sai-xac-nhan", () => {
    expect(decideDeletion(googleUser, { confirm: "xin chào" }, now)).toEqual({ ok: false, error: "sai-xac-nhan" });
    expect(decideDeletion(googleUser, {}, now)).toEqual({ ok: false, error: "sai-xac-nhan" });
    expect(decideDeletion(googleUser, { password: "x" }, now)).toEqual({ ok: false, error: "sai-xac-nhan" });
  });
  it("chỉ OAuth: quá 10 phút hoặc thiếu last_sign_in_at -> can-dang-nhap-lai", () => {
    expect(decideDeletion({ ...googleUser, last_sign_in_at: stale }, { confirm: "XÓA" }, now)).toEqual({ ok: false, error: "can-dang-nhap-lai" });
    expect(decideDeletion({ ...googleUser, last_sign_in_at: null }, { confirm: "XÓA" }, now)).toEqual({ ok: false, error: "can-dang-nhap-lai" });
  });
  it("không có/rỗng identities -> đóng an toàn: đòi mật khẩu, không cho xóa bằng XÓA", () => {
    expect(decideDeletion({ email: "a@b.test" }, { confirm: "XÓA" }, now)).toEqual({ ok: false, error: "body" });
    expect(decideDeletion({ email: "a@b.test", identities: [] }, { confirm: "XÓA" }, now)).toEqual({ ok: false, error: "body" });
    expect(decideDeletion({ email: "a@b.test" }, { password: "x" }, now)).toMatchObject({ ok: true, method: "password" });
  });
  it("mã lỗi mới có trạng thái HTTP và câu tiếng Việt", () => {
    expect(DELETE_STATUS["can-dang-nhap-lai"]).toBe(401);
    expect(DELETE_STATUS["sai-xac-nhan"]).toBe(400);
    expect(deleteErrorMessage("can-dang-nhap-lai")).toContain("đăng nhập lại bằng Google");
  });
});
