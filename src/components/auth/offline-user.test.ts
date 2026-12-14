import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { authCookieNames, isNetworkSessionError, soleOnboardedUser } from "./offline-user";

function storage(entries: Record<string, string>) {
  const keys = Object.keys(entries);
  return { length: keys.length, key: (i: number) => keys[i] ?? null, getItem: (k: string) => entries[k] ?? null };
}

const A = "00000000-0000-4000-8000-000000000001";
const B = "00000000-0000-4000-8000-0000000000b2";

describe("soleOnboardedUser", () => {
  it("0 dấu: không đoán", () => {
    expect(soleOnboardedUser(storage({ "nihongo:voice": "x", "nihongo:kaiwa-done:abc": "[]" }))).toBeNull();
  });

  it("đúng 1 dấu: trả userId đó, bỏ qua khóa khác", () => {
    expect(soleOnboardedUser(storage({ "nihongo:voice": "x", [`nihongo:onboarded:${A}`]: "1" }))).toBe(A);
  });

  it("2 dấu: không đoán", () => {
    expect(soleOnboardedUser(storage({ [`nihongo:onboarded:${A}`]: "1", [`nihongo:onboarded:${B}`]: "1" }))).toBeNull();
  });

  it("dấu giá trị lạ hoặc id rỗng không tính; storage ném lỗi thì null", () => {
    expect(soleOnboardedUser(storage({ [`nihongo:onboarded:${A}`]: "0", "nihongo:onboarded:": "1" }))).toBeNull();
    expect(soleOnboardedUser(storage({ [`nihongo:onboarded:${A}`]: "0", [`nihongo:onboarded:${B}`]: "1" }))).toBe(B);
    const broken = {
      length: 1,
      key: () => {
        throw new Error("SecurityError");
      },
      getItem: () => null,
    };
    expect(soleOnboardedUser(broken)).toBeNull();
  });
});

describe("isNetworkSessionError", () => {
  it("chỉ AuthRetryableFetchError (fetch lỗi/5xx) là lỗi mạng; null nghĩa là máy không có phiên, kể cả khi offline", () => {
    expect(isNetworkSessionError(new AuthRetryableFetchError("Failed to fetch", 0))).toBe(true);
    expect(isNetworkSessionError(new AuthApiError("Invalid Refresh Token", 400, "refresh_token_not_found"))).toBe(false);
    expect(isNetworkSessionError(null)).toBe(false);
    expect(isNetworkSessionError(new Error("x"))).toBe(false);
  });
});

describe("authCookieNames", () => {
  it("lấy cookie phiên và các khúc .0 .1, bỏ code-verifier và cookie khác", () => {
    const c =
      "a=1; sb-abc-auth-token=base64-x; sb-abc-auth-token.0=p0; sb-abc-auth-token.1=p1; sb-abc-auth-token-code-verifier=v; nihongo=2";
    expect(authCookieNames(c)).toEqual(["sb-abc-auth-token", "sb-abc-auth-token.0", "sb-abc-auth-token.1"]);
    expect(authCookieNames("")).toEqual([]);
  });
});
