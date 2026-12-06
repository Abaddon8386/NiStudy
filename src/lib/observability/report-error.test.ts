import { afterEach, describe, expect, it, vi } from "vitest";

const captureException = vi.fn();
vi.mock("@sentry/nextjs", () => ({ captureException }));

afterEach(() => {
  vi.unstubAllEnvs();
  captureException.mockClear();
  vi.resetModules();
});

describe("reportError", () => {
  it("không có DSN thì không làm gì", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    const { reportError } = await import("./report-error");
    reportError(new Error("x"));
    await new Promise((r) => setTimeout(r, 10));
    expect(captureException).not.toHaveBeenCalled();
  });

  it("có DSN thì nạp SDK và gửi lỗi", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://k@o0.ingest.sentry.io/0");
    const { reportError } = await import("./report-error");
    const err = new Error("boom");
    reportError(err);
    await vi.waitFor(() => expect(captureException).toHaveBeenCalledWith(err));
  });
});
