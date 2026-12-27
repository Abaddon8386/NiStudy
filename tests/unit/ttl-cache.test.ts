import { describe, expect, it, vi } from "vitest";
import { createTtlCache } from "@/lib/learning/ttl-cache";

describe("createTtlCache", () => {
  it("hai lời gọi đồng thời chỉ fetch một lần", async () => {
    const fetcher = vi.fn().mockResolvedValue([1]);
    const c = createTtlCache(fetcher, 1000);
    const [a, b] = await Promise.all([c.get(), c.get()]);
    expect(a).toBe(b);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await c.get();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("lỗi thì lần sau fetch lại", async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new Error("x")).mockResolvedValue("ok");
    const c = createTtlCache(fetcher, 1000);
    await expect(c.get()).rejects.toThrow("x");
    await expect(c.get()).resolves.toBe("ok");
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("quá hạn thì fetch lại", async () => {
    let t = 0;
    const fetcher = vi.fn().mockResolvedValue("v");
    const c = createTtlCache(fetcher, 30 * 60 * 1000, () => t);
    await c.get();
    t = 30 * 60 * 1000 - 1;
    await c.get();
    expect(fetcher).toHaveBeenCalledTimes(1);
    t = 30 * 60 * 1000;
    await c.get();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("reset xóa cache", async () => {
    const fetcher = vi.fn().mockResolvedValue("v");
    const c = createTtlCache(fetcher, 1000);
    await c.get();
    c.reset();
    await c.get();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
