import { describe, expect, it, vi } from "vitest";
import type { ReviewPayload } from "./review";
import { ReviewOutbox, SubmitError, settleOutbox, type OutboxStore, type SubmitResult } from "./review-outbox";

const U = "u1";
const mk = (n: number) => ({ review_id: `r${n}` }) as unknown as ReviewPayload;
const ok = (batch: ReviewPayload[]): SubmitResult[] =>
  batch.map((b) => ({ review_id: b.review_id, status: "accepted" }));

function setup(submit: (b: ReviewPayload[]) => Promise<SubmitResult[]>) {
  let t = 0;
  const timers: { fn: () => void; ms: number }[] = [];
  const warn = vi.fn();
  const outbox = new ReviewOutbox(submit, {
    now: () => t,
    schedule: (fn, ms) => timers.push({ fn, ms }),
    warn,
  });
  return { outbox, timers, warn, advance: (ms: number) => (t += ms) };
}

describe("ReviewOutbox", () => {
  it("gửi lô tối đa 20 lượt và bỏ khỏi hàng chờ khi accepted/duplicate", async () => {
    const batches: number[] = [];
    const { outbox } = setup(async (b) => {
      batches.push(b.length);
      return b.map((x, i) => ({ review_id: x.review_id, status: i % 2 ? "duplicate" : "accepted" }));
    });
    // enqueue tự gửi; lượt thêm khi đang gửi được vòng lặp lấy tiếp theo từng lô.
    for (let i = 0; i < 45; i++) outbox.enqueue(mk(i), U);
    await vi.waitFor(() => expect(outbox.size).toBe(0));
    expect(Math.max(...batches)).toBeLessThanOrEqual(20);
    expect(batches.reduce((a, b) => a + b, 0)).toBe(45);
  });

  it("rejected: cảnh báo và bỏ; thiếu trong kết quả: giữ lại", async () => {
    const { outbox, warn } = setup(async (b) =>
      b.filter((x) => x.review_id === "r1").map((x) => ({ review_id: x.review_id, status: "rejected" })),
    );
    outbox.enqueue(mk(1), U);
    outbox.enqueue(mk(2), U);
    await outbox.flush();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(outbox.size).toBe(1); // r2 bị bỏ sót nên còn
  });

  it("đếm lượt bị từ chối (cả lô bị từ chối vĩnh viễn), báo qua onChange, đóng được và clear() đặt lại", async () => {
    let permanent = false;
    const onChange = vi.fn();
    const outbox = new ReviewOutbox(
      async (b) => {
        if (permanent) throw new SubmitError("22023", true);
        return b.map((x) => ({ review_id: x.review_id, status: x.review_id === "r1" ? "rejected" : "accepted" }));
      },
      { schedule: () => {}, warn: () => {}, onChange },
    );
    expect(outbox.rejectedCount).toBe(0);
    outbox.enqueue(mk(1), U);
    outbox.enqueue(mk(2), U);
    await vi.waitFor(() => expect(outbox.size).toBe(0));
    expect(outbox.rejectedCount).toBe(1);
    const calls = onChange.mock.calls.length;
    outbox.dismissRejected();
    expect(outbox.rejectedCount).toBe(0);
    expect(onChange.mock.calls.length).toBeGreaterThan(calls);
    permanent = true;
    outbox.enqueue(mk(3), U);
    outbox.enqueue(mk(4), U);
    await vi.waitFor(() => expect(outbox.size).toBe(0));
    expect(outbox.rejectedCount).toBeGreaterThanOrEqual(2);
    outbox.clear();
    expect(outbox.rejectedCount).toBe(0);
  });

  it("lỗi mạng: giữ lượt, backoff gấp đôi có trần, thành công thì đặt lại", async () => {
    let fail = true;
    const submit = vi.fn(async (b: ReviewPayload[]) => {
      if (fail) throw new Error("network");
      return ok(b);
    });
    const { outbox, timers, advance } = setup(submit);
    outbox.enqueue(mk(1), U);
    await outbox.flush(true);
    expect(outbox.size).toBe(1);
    expect(timers.at(-1)?.ms).toBe(2000);

    // Trong thời gian chờ, flush thường không gọi mạng.
    const calls = submit.mock.calls.length;
    await outbox.flush();
    expect(submit.mock.calls.length).toBe(calls);

    advance(2000);
    await outbox.flush();
    expect(timers.at(-1)?.ms).toBe(4000);
    for (let i = 0; i < 6; i++) {
      advance(60_000);
      await outbox.flush();
    }
    expect(timers.at(-1)?.ms).toBe(30_000);

    fail = false;
    advance(60_000);
    await outbox.flush();
    expect(outbox.size).toBe(0);
    fail = true;
    outbox.enqueue(mk(2), U);
    await outbox.flush(true);
    expect(timers.at(-1)?.ms).toBe(2000);
  });

  it("lỗi vĩnh viễn (SubmitError permanent): bỏ lô, không thử lại", async () => {
    const { outbox, warn, timers } = setup(async () => {
      throw new SubmitError("bad", true);
    });
    outbox.enqueue(mk(1), U);
    await outbox.flush(true);
    expect(outbox.size).toBe(0);
    expect(warn).toHaveBeenCalled();
    expect(timers).toHaveLength(0);
  });

  it("một lượt hỏng trong lô: chia đôi gửi lại, chỉ lượt hỏng bị bỏ và tính vào rejectedCount", async () => {
    const accepted: string[] = [];
    const { outbox } = setup(async (b) => {
      if (b.some((x) => x.review_id === "r3")) throw new SubmitError("22023", true);
      accepted.push(...b.map((x) => x.review_id));
      return ok(b);
    });
    for (let i = 1; i <= 5; i++) outbox.enqueue(mk(i), U);
    await vi.waitFor(() => expect(outbox.size).toBe(0));
    expect(accepted.sort()).toEqual(["r1", "r2", "r4", "r5"]);
    expect(outbox.rejectedCount).toBe(1);
    expect(outbox.failing).toBe(false);
  });

  it("chia đôi: lỗi tạm ở nửa sau giữ nửa đó, nửa trước đã gửi được bỏ", async () => {
    let netDown = false;
    const { outbox } = setup(async (b) => {
      if (b.length > 1 && b.some((x) => x.review_id === "r2")) throw new SubmitError("bad", true);
      if (netDown && b.some((x) => x.review_id === "r2")) throw new Error("mạng");
      if (b.length === 1 && b[0].review_id === "r1") netDown = true;
      return ok(b);
    });
    outbox.enqueue(mk(1), U);
    outbox.enqueue(mk(2), U);
    await vi.waitFor(() => expect(outbox.failing).toBe(true));
    expect(outbox.size).toBe(1);
    expect(outbox.rejectedCount).toBe(0);
  });

  it("clear() khi lô đang bay rồi lỗi mạng: không kẹt failing, không hẹn gửi lại", async () => {
    let fail!: (e: Error) => void;
    const { outbox, timers } = setup(
      () =>
        new Promise<SubmitResult[]>((_, rej) => {
          fail = rej;
        }),
    );
    outbox.enqueue(mk(1), U);
    await vi.waitFor(() => expect(fail).toBeTypeOf("function"));
    outbox.clear();
    fail(new Error("mạng"));
    await new Promise((r) => setTimeout(r, 10));
    expect(outbox.failing).toBe(false);
    expect(timers).toHaveLength(0);
  });

  it("không gửi chồng: flush đồng thời chỉ chạy một lần", async () => {
    let inFlight = 0;
    let max = 0;
    const { outbox } = setup(async (b) => {
      inFlight++;
      max = Math.max(max, inFlight);
      await Promise.resolve();
      inFlight--;
      return ok(b);
    });
    outbox.enqueue(mk(1), U);
    await Promise.all([outbox.flush(), outbox.flush(true)]);
    expect(max).toBe(1);
  });

  it("không gửi lượt của người dùng khác; clear làm rỗng", async () => {
    const sent: string[] = [];
    const warn = vi.fn();
    const outbox = new ReviewOutbox(
      async (b) => {
        sent.push(...b.map((x) => x.review_id));
        return ok(b);
      },
      { warn, currentUser: async () => "u2", schedule: () => {} },
    );
    outbox.enqueue(mk(1), "u1");
    outbox.enqueue(mk(2), "u2");
    await vi.waitFor(() => expect(outbox.size).toBe(0));
    expect(sent).toEqual(["r2"]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("1 lượt"));

    const held = new ReviewOutbox(
      async () => {
        throw new Error("x");
      },
      { schedule: () => {} },
    );
    held.enqueue(mk(3), "u1");
    await held.flush(true);
    expect(held.size).toBe(1);
    held.clear();
    expect(held.size).toBe(0);
  });

  it("đổi tài khoản: lượt của X thêm khi lô của Y đang gửi vẫn không bị gửi bằng phiên Y", async () => {
    const sent: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const outbox = new ReviewOutbox(
      async (b) => {
        sent.push(...b.map((x) => x.review_id));
        if (b.some((x) => x.review_id === "y1")) await gate;
        return ok(b);
      },
      { warn: vi.fn(), currentUser: async () => "Y", schedule: () => {} },
    );
    outbox.enqueue({ review_id: "y1" } as unknown as ReviewPayload, "Y");
    await vi.waitFor(() => expect(sent).toEqual(["y1"]));
    // Lô y1 đang gửi (bị giữ); lúc này tab cũ của X thêm một lượt.
    outbox.enqueue(mk(9), "X");
    release();
    await vi.waitFor(() => expect(outbox.size).toBe(0));
    expect(sent).toEqual(["y1"]);
  });

  /** Kho bền mà persist bị giữ: tạo cửa sổ "đang chờ ghi bền" trước khi gửi. */
  function slowStore() {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const store: OutboxStore = {
      persist: () => gate,
      remove: async () => {},
      loadForUser: async () => [],
    };
    return { store, release };
  }

  it("đổi người dùng trong lúc chờ ghi bền: không gửi lô của X bằng phiên Y", async () => {
    const sent: string[] = [];
    let uid: string | null = "X";
    const { store, release } = slowStore();
    const outbox = new ReviewOutbox(
      async (b) => {
        sent.push(...b.map((x) => x.review_id));
        return ok(b);
      },
      { warn: vi.fn(), currentUser: async () => uid, schedule: () => {}, store },
    );
    outbox.enqueue(mk(1), "X");
    await new Promise((r) => setTimeout(r, 10)); // dropForeign đã qua, đang chờ persisted
    uid = "Y";
    release();
    await vi.waitFor(() => expect(outbox.size).toBe(0));
    expect(sent).toEqual([]);
  });

  it("clear() trong lúc chờ ghi bền: lô đã cắt không được gửi", async () => {
    const sent: string[] = [];
    const { store, release } = slowStore();
    const outbox = new ReviewOutbox(
      async (b) => {
        sent.push(...b.map((x) => x.review_id));
        return ok(b);
      },
      { warn: vi.fn(), currentUser: async () => "X", schedule: () => {}, store },
    );
    outbox.enqueue(mk(1), "X");
    await new Promise((r) => setTimeout(r, 10));
    outbox.clear();
    release();
    await new Promise((r) => setTimeout(r, 20));
    expect(sent).toEqual([]);
    expect(outbox.size).toBe(0);
  });

  it("currentUser chưa rõ (undefined): giữ nguyên lượt, không gửi, backoff", async () => {
    const submit = vi.fn(async (b: ReviewPayload[]) => ok(b));
    const timers: number[] = [];
    const outbox = new ReviewOutbox(submit, {
      warn: vi.fn(),
      currentUser: async () => undefined,
      schedule: (_fn, ms) => timers.push(ms),
    });
    outbox.enqueue(mk(1), "X");
    outbox.enqueue(mk(2), "X");
    await outbox.flush(true);
    expect(outbox.size).toBe(2);
    expect(submit).not.toHaveBeenCalled();
    expect(timers.length).toBeGreaterThan(0);
  });

  it("currentUser ném lỗi (CODE-08): flush không reject, giữ lượt, hẹn thử lại; lần sau gửi được", async () => {
    const submit = vi.fn(async (b: ReviewPayload[]) => ok(b));
    const timers: { fn: () => void; ms: number }[] = [];
    const warn = vi.fn();
    let calls = 0;
    const outbox = new ReviewOutbox(submit, {
      warn,
      currentUser: async () => {
        if (calls++ === 0) throw new Error("LockAcquireTimeoutError");
        return "X";
      },
      schedule: (fn, ms) => timers.push({ fn, ms }),
    });
    outbox.enqueue(mk(1), "X");
    await expect(outbox.flush(true)).resolves.toBeUndefined();
    expect(outbox.size).toBe(1);
    expect(outbox.failing).toBe(true);
    expect(submit).not.toHaveBeenCalled();
    expect(timers).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith("outbox: không đọc được người dùng hiện tại", expect.any(Error));

    await outbox.flush(true);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(outbox.size).toBe(0);
    expect(outbox.failing).toBe(false);
  });
});

/** Kho bền giả trong bộ nhớ: ghi lại thứ tự thao tác để kiểm "ghi trước khi gửi". */
function fakeStore() {
  const rows = new Map<string, { userId: string; p: ReviewPayload }>();
  const log: string[] = [];
  const store: OutboxStore = {
    async persist(userId, p) {
      await Promise.resolve();
      log.push(`persist:${p.review_id}`);
      rows.set(p.review_id, { userId, p });
    },
    async remove(ids) {
      for (const id of ids) {
        log.push(`remove:${id}`);
        rows.delete(id);
      }
    },
    async loadForUser(userId) {
      return [...rows.values()].filter((r) => r.userId === userId).map((r) => r.p);
    },
  };
  return { store, rows, log };
}

const mkAt = (n: number, at: string) => ({ review_id: `r${n}`, reviewed_at: at }) as unknown as ReviewPayload;

describe("ReviewOutbox với kho bền", () => {
  it("ghi kho trước khi gửi; accepted/duplicate/rejected thì xóa khỏi kho", async () => {
    const { store, rows, log } = fakeStore();
    const warn = vi.fn();
    const outbox = new ReviewOutbox(
      async (b) =>
        b.map((x) => ({
          review_id: x.review_id,
          status: { r1: "accepted", r2: "duplicate", r3: "rejected" }[x.review_id] ?? "accepted",
        })),
      { store, warn, schedule: () => {} },
    );
    outbox.enqueue(mk(1), U);
    outbox.enqueue(mk(2), U);
    outbox.enqueue(mk(3), U);
    await vi.waitFor(() => expect(outbox.size).toBe(0));
    await vi.waitFor(() => expect(rows.size).toBe(0));
    expect(log.indexOf("persist:r1")).toBeLessThan(log.indexOf("remove:r1"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("bị từ chối"), "r3");
  });

  it("persist xong rồi mới gọi submit", async () => {
    const { store, rows } = fakeStore();
    let storedAtSubmit = -1;
    const outbox = new ReviewOutbox(
      async (b) => {
        storedAtSubmit = rows.size;
        return ok(b);
      },
      { store, schedule: () => {} },
    );
    await outbox.enqueue(mk(1), U);
    await vi.waitFor(() => expect(outbox.size).toBe(0));
    expect(storedAtSubmit).toBe(1);
  });

  it("lỗi mạng giữ nguyên trong kho; lỗi kho chỉ cảnh báo, lượt vẫn được gửi", async () => {
    const { store, rows } = fakeStore();
    const outbox = new ReviewOutbox(
      async () => {
        throw new Error("network");
      },
      { store, schedule: () => {} },
    );
    await outbox.enqueue(mk(1), U);
    await outbox.flush(true);
    expect(outbox.size).toBe(1);
    expect(outbox.failing).toBe(true);
    expect(rows.has("r1")).toBe(true);

    const warn = vi.fn();
    const broken: OutboxStore = {
      persist: async () => {
        throw new Error("quota");
      },
      remove: async () => {},
      loadForUser: async () => [],
    };
    const sent: string[] = [];
    const o2 = new ReviewOutbox(
      async (b) => {
        sent.push(...b.map((x) => x.review_id));
        return ok(b);
      },
      { store: broken, warn, schedule: () => {} },
    );
    await o2.enqueue(mk(9), U);
    await vi.waitFor(() => expect(o2.size).toBe(0));
    expect(sent).toEqual(["r9"]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("IndexedDB"), expect.any(Error));
  });

  it("hydrate chỉ nạp đúng người dùng, không nạp trùng, gửi theo thứ tự reviewed_at", async () => {
    const { store, rows } = fakeStore();
    rows.set("r2", { userId: "u1", p: mkAt(2, "2026-11-20T10:00:02Z") });
    rows.set("r1", { userId: "u1", p: mkAt(1, "2026-11-20T10:00:01Z") });
    rows.set("r3", { userId: "u2", p: mkAt(3, "2026-11-20T10:00:00Z") });
    const sent: string[] = [];
    const outbox = new ReviewOutbox(
      async (b) => {
        sent.push(...b.map((x) => x.review_id));
        return ok(b);
      },
      { store, schedule: () => {}, currentUser: async () => "u1" },
    );
    await outbox.hydrate("u1");
    await outbox.hydrate("u1"); // lần hai không nạp trùng
    await vi.waitFor(() => expect(outbox.size).toBe(0));
    expect(sent).toEqual(["r1", "r2"]);
    await vi.waitFor(() => expect([...rows.keys()]).toEqual(["r3"])); // lượt của u2 còn nguyên
  });

  it("lượt người dùng khác trong bộ nhớ bị bỏ nhưng bản bền của họ giữ nguyên", async () => {
    const { store, rows } = fakeStore();
    const outbox = new ReviewOutbox(async (b) => ok(b), {
      store,
      schedule: () => {},
      warn: () => {},
      currentUser: async () => "u2",
    });
    await outbox.enqueue(mk(1), "u1");
    await vi.waitFor(() => expect(outbox.size).toBe(0));
    expect(rows.has("r1")).toBe(true);
  });

  it("clear làm rỗng bộ nhớ", async () => {
    const { store } = fakeStore();
    const outbox = new ReviewOutbox(
      async () => {
        throw new Error("x");
      },
      { store, schedule: () => {} },
    );
    await outbox.enqueue(mk(1), U);
    await outbox.flush(true);
    outbox.clear();
    expect(outbox.size).toBe(0);
    expect(outbox.failing).toBe(false);
  });

  it("unpersistedCount: ghi kho lỗi đếm 1, ghi được thì 0", async () => {
    const hold = () =>
      new ReviewOutbox(
        async () => {
          throw new Error("offline");
        },
        { schedule: () => {}, warn: () => {}, store: undefined },
      );
    const { store } = fakeStore();
    const good = new ReviewOutbox(async () => { throw new Error("x"); }, { store, schedule: () => {} });
    await good.enqueue(mk(1), U);
    expect(good.size).toBe(1);
    expect(good.unpersistedCount).toBe(0);

    const broken: OutboxStore = {
      persist: async () => { throw new Error("quota"); },
      remove: async () => {},
      loadForUser: async () => [],
    };
    const bad = new ReviewOutbox(async () => { throw new Error("x"); }, { store: broken, schedule: () => {}, warn: () => {} });
    await bad.enqueue(mk(2), U);
    expect(bad.size).toBe(1);
    expect(bad.unpersistedCount).toBe(1);
    expect(hold().unpersistedCount).toBe(0);
  });
});

describe("settleOutbox", () => {
  it("hàng chờ rỗng hoặc offline: không chờ, không gửi", async () => {
    const flush = vi.fn(async () => {});
    await settleOutbox({ size: 0, flush }, true);
    await settleOutbox({ size: 3, flush }, false);
    expect(flush).not.toHaveBeenCalled();
  });

  it("còn lượt và online: chờ flush xong", async () => {
    let done = false;
    const flush = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 10));
      done = true;
    });
    await settleOutbox({ size: 2, flush }, true, 1000);
    expect(flush).toHaveBeenCalledWith(true);
    expect(done).toBe(true);
  });

  it("flush treo: dừng chờ sau maxMs; flush lỗi cũng không ném", async () => {
    vi.useFakeTimers();
    try {
      const hang = vi.fn(() => new Promise<void>(() => {}));
      let resolved = false;
      const p = settleOutbox({ size: 1, flush: hang }, true, 3000).then(() => (resolved = true));
      await vi.advanceTimersByTimeAsync(2999);
      expect(resolved).toBe(false);
      await vi.advanceTimersByTimeAsync(2);
      await p;
      expect(resolved).toBe(true);
    } finally {
      vi.useRealTimers();
    }
    await expect(settleOutbox({ size: 1, flush: async () => Promise.reject(new Error("x")) }, true)).resolves.toBeUndefined();
  });
});
