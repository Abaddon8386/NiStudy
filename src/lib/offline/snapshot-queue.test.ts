import { afterEach, describe, expect, it, vi } from "vitest";
import { isSessionDone, markSessionDone, queueSnapshotOp, waitSnapshotOps } from "./snapshot-queue";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("snapshot-queue", () => {
  it("chạy tuần tự theo thứ tự xếp", async () => {
    const log: string[] = [];
    let release!: () => void;
    queueSnapshotOp(() => new Promise<void>((r) => (release = r)).then(() => log.push("a")));
    queueSnapshotOp(async () => log.push("b"));
    await Promise.resolve();
    expect(log).toEqual([]);
    release();
    await waitSnapshotOps();
    expect(log).toEqual(["a", "b"]);
  });

  it("thao tác lỗi không làm đứt chuỗi", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const next = vi.fn(async () => {});
    queueSnapshotOp(() => Promise.reject(new Error("hỏng")));
    queueSnapshotOp(next);
    await waitSnapshotOps();
    expect(next).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledOnce();
  });

  it("đánh dấu phiên đã xong", () => {
    expect(isSessionDone("s1")).toBe(false);
    markSessionDone("s1");
    expect(isSessionDone("s1")).toBe(true);
    expect(isSessionDone("s2")).toBe(false);
  });

  // Để cuối: thao tác treo giữ chuỗi của module cho tới khi nhả.
  it("hết hạn chờ thì trả về dù thao tác còn treo", async () => {
    vi.useFakeTimers();
    let release!: () => void;
    queueSnapshotOp(() => new Promise<void>((r) => (release = r)));
    let done = false;
    const wait = waitSnapshotOps().then(() => (done = true));
    await vi.advanceTimersByTimeAsync(2999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await wait;
    expect(done).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    release();
  });
});
