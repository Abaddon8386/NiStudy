import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSentryOptions, getServerDsn } from "./config";

const DSN = "https://examplePublicKey@o0.ingest.sentry.io/0";

describe("getServerDsn", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("không có biến nào thì undefined (Sentry tắt)", () => {
    vi.stubEnv("SENTRY_DSN", "");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    expect(getServerDsn()).toBeUndefined();
  });
  it("ưu tiên SENTRY_DSN, rồi tới NEXT_PUBLIC_SENTRY_DSN", () => {
    vi.stubEnv("SENTRY_DSN", "a");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "b");
    expect(getServerDsn()).toBe("a");
    vi.stubEnv("SENTRY_DSN", "");
    expect(getServerDsn()).toBe("b");
  });
});

describe("buildSentryOptions", () => {
  const opts = buildSentryOptions(DSN);

  it("không bật tracing, replay, profiling, logs, PII", () => {
    const o = opts as Record<string, unknown>;
    expect(o.tracesSampleRate).toBeUndefined();
    expect(o.tracesSampler).toBeUndefined();
    expect(o.replaysSessionSampleRate).toBeUndefined();
    expect(o.replaysOnErrorSampleRate).toBeUndefined();
    expect(o.profilesSampleRate).toBeUndefined();
    expect(o.tunnel).toBeUndefined();
    expect(opts.enableLogs).toBe(false);
    expect(opts.sendDefaultPii).toBe(false);
    expect(opts.dsn).toBe(DSN);
  });
  it("gắn bộ lọc dữ liệu", () => {
    expect(opts.beforeSend).toBeTypeOf("function");
    expect(opts.beforeSendTransaction).toBeTypeOf("function");
    expect(opts.beforeBreadcrumb).toBeTypeOf("function");
  });
  it("loại tích hợp tracing/replay/feedback/profiling, giữ phần còn lại", () => {
    const kept = opts
      .integrations([
        { name: "BrowserTracing" },
        { name: "Replay" },
        { name: "Feedback" },
        { name: "BrowserProfiling" },
        { name: "GlobalHandlers" },
        { name: "Breadcrumbs" },
      ])
      .map((i) => i.name);
    expect(kept).toEqual(["GlobalHandlers", "Breadcrumbs"]);
  });
});
