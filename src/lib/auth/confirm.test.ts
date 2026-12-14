import { describe, expect, it } from "vitest";
import { CONFIRM_EMAIL_FAILED, CONFIRM_FAILED, CONFIRM_GOOGLE_CANCELLED, CONFIRM_GOOGLE_FAILED, confirmPageUrl, isSameOrigin, planConfirm, planConfirmForm } from "./confirm";

const plan = (q: string) => planConfirm(new URLSearchParams(q));

describe("planConfirm", () => {
  it("token_hash + type email/signup -> verifyOtp tới /khoi-dau", () => {
    expect(plan("token_hash=h&type=email")).toEqual({
      kind: "verify_otp",
      tokenHash: "h",
      type: "email",
      target: "/khoi-dau",
      onFail: CONFIRM_EMAIL_FAILED,
    });
    expect(plan("token_hash=h&type=signup")).toMatchObject({ kind: "verify_otp", target: "/khoi-dau" });
  });
  it("token_hash + type recovery -> /dat-lai-mat-khau", () => {
    expect(plan("token_hash=h&type=recovery")).toMatchObject({ kind: "verify_otp", target: "/dat-lai-mat-khau" });
  });
  it("type trùng thuộc tính Object.prototype không được coi là hợp lệ", () => {
    for (const t of ["constructor", "__proto__", "toString", "hasOwnProperty"]) {
      expect(plan(`token_hash=h&type=${t}`)).toEqual({ kind: "fail", onFail: CONFIRM_EMAIL_FAILED });
    }
    expect(plan("token_hash=h&type=constructor&code=abc")).toMatchObject({ kind: "exchange_code" });
  });
  it("code mặc định -> exchange tới /khoi-dau", () => {
    expect(plan("code=abc")).toEqual({ kind: "exchange_code", code: "abc", target: "/khoi-dau", onFail: CONFIRM_EMAIL_FAILED });
  });
  it("code + luong=dat-lai -> /dat-lai-mat-khau", () => {
    expect(plan("code=abc&luong=dat-lai")).toMatchObject({ kind: "exchange_code", target: "/dat-lai-mat-khau" });
  });
  it("luong khác hoặc URL tùy ý không đổi đích", () => {
    expect(plan("code=abc&luong=https://evil.example")).toMatchObject({ target: "/khoi-dau" });
    expect(plan("code=abc&next=https://evil.example")).toMatchObject({ target: "/khoi-dau" });
  });
  it("error hoặc error_code -> fail, kể cả khi có code", () => {
    expect(plan("error=access_denied&error_code=otp_expired")).toEqual({ kind: "fail", onFail: CONFIRM_EMAIL_FAILED });
    expect(plan("code=abc&error_code=otp_expired")).toEqual({ kind: "fail", onFail: CONFIRM_EMAIL_FAILED });
    expect(plan("code=abc&error=x")).toEqual({ kind: "fail", onFail: CONFIRM_EMAIL_FAILED });
  });
  it("thiếu tham số hoặc type lạ không có code -> fail", () => {
    expect(plan("")).toEqual({ kind: "fail", onFail: CONFIRM_EMAIL_FAILED });
    expect(plan("token_hash=h")).toEqual({ kind: "fail", onFail: CONFIRM_EMAIL_FAILED });
    expect(plan("token_hash=h&type=magiclink")).toEqual({ kind: "fail", onFail: CONFIRM_EMAIL_FAILED });
    expect(plan("type=email")).toEqual({ kind: "fail", onFail: CONFIRM_EMAIL_FAILED });
  });
  it("type lạ nhưng có code thì dùng code", () => {
    expect(plan("token_hash=h&type=magiclink&code=c")).toMatchObject({ kind: "exchange_code" });
  });
  it("đích lỗi: xác nhận email -> loi=xac-nhan; đặt lại mật khẩu -> loi=lien-ket-het-han", () => {
    expect(plan("code=abc")).toMatchObject({ onFail: "/dang-nhap?loi=xac-nhan" });
    expect(plan("token_hash=h&type=signup")).toMatchObject({ onFail: CONFIRM_EMAIL_FAILED });
    expect(plan("code=abc&luong=dat-lai")).toMatchObject({ onFail: CONFIRM_FAILED });
    expect(plan("token_hash=h&type=recovery")).toMatchObject({ onFail: CONFIRM_FAILED });
    expect(plan("luong=dat-lai&error_code=otp_expired")).toEqual({ kind: "fail", onFail: CONFIRM_FAILED });
    expect(plan("")).toEqual({ kind: "fail", onFail: CONFIRM_EMAIL_FAILED });
    expect(CONFIRM_FAILED).toBe("/dang-nhap?loi=lien-ket-het-han");
    expect(CONFIRM_EMAIL_FAILED).toBe("/dang-nhap?loi=xac-nhan");
  });

  it("luong=google-xoa: code -> /cai-dat?xoa-tai-khoan=1 cố định; lỗi -> /cai-dat?loi=google", () => {
    expect(plan("code=abc&luong=google-xoa")).toEqual({
      kind: "exchange_code",
      code: "abc",
      target: "/cai-dat?xoa-tai-khoan=1",
      onFail: "/cai-dat?loi=google",
    });
    expect(plan("code=abc&luong=google-xoa&next=https://evil.example&redirect_to=//evil")).toMatchObject({
      target: "/cai-dat?xoa-tai-khoan=1",
    });
    expect(plan("luong=google-xoa&error=access_denied")).toEqual({ kind: "fail", onFail: "/cai-dat?loi=google" });
    expect(plan("luong=google-xoa")).toEqual({ kind: "fail", onFail: "/cai-dat?loi=google" });
  });

  it("luong=google: code -> trang chính; lỗi -> thông báo Google, không đổi đích theo URL tùy ý", () => {
    expect(plan("code=abc&luong=google")).toEqual({ kind: "exchange_code", code: "abc", target: "/", onFail: CONFIRM_GOOGLE_FAILED });
    expect(plan("code=abc&luong=google&next=https://evil.example")).toMatchObject({ target: "/" });
    expect(plan("luong=google&error=access_denied&error_description=x")).toEqual({ kind: "fail", onFail: CONFIRM_GOOGLE_CANCELLED });
    expect(plan("luong=google&error=server_error")).toEqual({ kind: "fail", onFail: CONFIRM_GOOGLE_FAILED });
    expect(plan("luong=google")).toEqual({ kind: "fail", onFail: CONFIRM_GOOGLE_FAILED });
  });
});

describe("confirmPageUrl", () => {
  const url = (q: string) => confirmPageUrl(new URLSearchParams(q));
  it("giữ đúng token_hash, type và luong=dat-lai, bỏ tham số khác", () => {
    expect(url("token_hash=h&type=email&next=https://evil.example")).toBe("/xac-nhan-email?token_hash=h&type=email");
    expect(url("luong=dat-lai&token_hash=h&type=recovery")).toBe("/xac-nhan-email?token_hash=h&type=recovery&luong=dat-lai");
    expect(url("luong=khac&token_hash=h&type=recovery")).toBe("/xac-nhan-email?token_hash=h&type=recovery");
  });
  it("không áp cho code, lỗi hay tham số thiếu/sai", () => {
    for (const q of ["code=abc", "token_hash=h", "type=email", "token_hash=h&type=magiclink", "token_hash=h&type=email&error=x", ""]) {
      expect(url(q)).toBeNull();
    }
  });
});

describe("planConfirmForm", () => {
  const form = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.set(k, v);
    return f;
  };
  it("chấp nhận token_hash + type hợp lệ, bỏ qua trường lạ", () => {
    expect(planConfirmForm(form({ token_hash: "h", type: "email", next: "https://evil.example" }))).toMatchObject({
      kind: "verify_otp",
      target: "/khoi-dau",
    });
    expect(planConfirmForm(form({ token_hash: "h", type: "recovery", luong: "dat-lai" }))).toMatchObject({ target: "/dat-lai-mat-khau" });
  });
  it("từ chối code, thiếu hay sai tham số", () => {
    expect(planConfirmForm(form({ code: "abc" }))).toBeNull();
    expect(planConfirmForm(form({ token_hash: "h" }))).toBeNull();
    expect(planConfirmForm(form({ token_hash: "h", type: "magiclink" }))).toBeNull();
  });
});

describe("isSameOrigin", () => {
  it("chỉ chấp nhận Origin trùng", () => {
    expect(isSameOrigin("https://a.test/auth/confirm", "https://a.test")).toBe(true);
    expect(isSameOrigin("https://a.test/auth/confirm", "https://evil.test")).toBe(false);
    expect(isSameOrigin("https://a.test/auth/confirm", "null")).toBe(false);
    expect(isSameOrigin("https://a.test/auth/confirm", null)).toBe(false);
  });
});
