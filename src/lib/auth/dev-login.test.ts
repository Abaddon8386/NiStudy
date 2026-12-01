import { describe, expect, it } from "vitest";
import { devLoginEnabled, devLoginMessage } from "./dev-login";

describe("devLoginEnabled", () => {
  it("chỉ bật khi development", () => {
    expect(devLoginEnabled("development")).toBe(true);
    expect(devLoginEnabled("production")).toBe(false);
    expect(devLoginEnabled("test")).toBe(false);
    expect(devLoginEnabled(undefined)).toBe(false);
    expect(devLoginEnabled("")).toBe(false);
  });
});

describe("devLoginMessage", () => {
  it("503 báo thiếu cấu hình, còn lại báo chung", () => {
    expect(devLoginMessage(503)).toContain("DEV_LOGIN_EMAIL");
    expect(devLoginMessage(401)).toContain("Kiểm tra tài khoản thử");
    expect(devLoginMessage(500)).toContain("Kiểm tra tài khoản thử");
  });
});
