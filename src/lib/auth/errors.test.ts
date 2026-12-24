import { describe, expect, it } from "vitest";
import { classifyAuthError, classifySignInFailure, isChunkLoadFailure } from "./errors";

describe("classifyAuthError", () => {
  it("429 là rate_limit", () => {
    expect(classifyAuthError({ status: 429 })).toBe("rate_limit");
  });
  it("mã over_request_rate_limit và over_email_send_rate_limit là rate_limit", () => {
    expect(classifyAuthError({ status: 400, code: "over_request_rate_limit" })).toBe("rate_limit");
    expect(classifyAuthError({ code: "over_email_send_rate_limit" })).toBe("rate_limit");
  });
  it("user_already_exists và email_exists là already_exists", () => {
    expect(classifyAuthError({ status: 422, code: "user_already_exists" })).toBe("already_exists");
    expect(classifyAuthError({ code: "email_exists" })).toBe("already_exists");
  });
  it("rate_limit thắng khi có cả status 429 lẫn mã khác", () => {
    expect(classifyAuthError({ status: 429, code: "user_already_exists" })).toBe("rate_limit");
  });
  it("lỗi khác, null, undefined, status 0 là other", () => {
    expect(classifyAuthError({ status: 400, code: "invalid_credentials" })).toBe("other");
    expect(classifyAuthError({ code: "email_not_confirmed" })).toBe("other");
    expect(classifyAuthError({ status: 0 })).toBe("other");
    expect(classifyAuthError({})).toBe("other");
    expect(classifyAuthError(null)).toBe("other");
    expect(classifyAuthError(undefined)).toBe("other");
  });
});

describe("classifySignInFailure", () => {
  const retry = (status: number) => ({ name: "AuthRetryableFetchError", status });
  it("fetch lỗi (status 0) hoặc offline là network", () => {
    expect(classifySignInFailure(retry(0), true)).toBe("network");
    expect(classifySignInFailure(retry(503), false)).toBe("network");
    expect(classifySignInFailure({ status: 400 }, false)).toBe("network");
  });
  it("máy chủ lỗi 5xx khi còn mạng là server", () => {
    expect(classifySignInFailure(retry(502), true)).toBe("server");
    expect(classifySignInFailure(retry(503), true)).toBe("server");
    expect(classifySignInFailure({ name: "AuthApiError", status: 500 }, true)).toBe("server");
  });
  it("429 là rate_limit, lỗi xác thực còn lại là invalid", () => {
    expect(classifySignInFailure({ status: 429 }, true)).toBe("rate_limit");
    expect(classifySignInFailure({ status: 400, code: "invalid_credentials" }, true)).toBe("invalid");
  });
});

describe("isChunkLoadFailure", () => {
  it("nhận lỗi tải chunk/import động", () => {
    const e = new Error("x");
    e.name = "ChunkLoadError";
    expect(isChunkLoadFailure(e)).toBe(true);
    expect(isChunkLoadFailure(new TypeError("Failed to fetch dynamically imported module: /a.js"))).toBe(true);
    expect(isChunkLoadFailure(new TypeError("Importing a module script failed."))).toBe(true);
  });
  it("không nhận lỗi khác", () => {
    expect(isChunkLoadFailure(new Error("boom"))).toBe(false);
    expect(isChunkLoadFailure(new TypeError("x is undefined"))).toBe(false);
    expect(isChunkLoadFailure("Failed to fetch")).toBe(false);
  });
});
