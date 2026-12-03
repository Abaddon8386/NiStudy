import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchProfile = vi.fn();
const rpc = vi.fn();
vi.mock("@/lib/profile/settings", () => ({ fetchProfile: () => fetchProfile() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc }) }));

import { loadTodaySession } from "./api";

const profileOk = { ok: true, data: { email: "a@b.c", profile: { newPerDay: 10, knowsKana: false } } };
const queueOk = { data: { due: [], new_candidates: [], new_done_today: 0 }, error: null };

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe("loadTodaySession", () => {
  beforeEach(() => {
    fetchProfile.mockReset();
    rpc.mockReset();
  });

  it("gọi get_today_queue ngay khi hồ sơ còn chưa xong (song song)", async () => {
    const prof = deferred<typeof profileOk>();
    fetchProfile.mockReturnValue(prof.promise);
    rpc.mockResolvedValue(queueOk);
    const p = loadTodaySession(new Date("2026-12-03T05:00:00Z"));
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc.mock.calls[0][0]).toBe("get_today_queue");
    prof.resolve(profileOk);
    expect(await p).toEqual({ ok: true, cards: [] });
  });

  it("lỗi hồ sơ được báo trước lỗi hàng đợi", async () => {
    fetchProfile.mockResolvedValue({ ok: false, error: "no-profile" });
    rpc.mockResolvedValue({ data: null, error: { message: "rpc-fail" } });
    expect(await loadTodaySession()).toEqual({ ok: false, error: "no-profile" });
  });

  it("hồ sơ tốt, RPC lỗi: báo lỗi RPC", async () => {
    fetchProfile.mockResolvedValue(profileOk);
    rpc.mockResolvedValue({ data: null, error: { message: "rpc-fail" } });
    expect(await loadTodaySession()).toEqual({ ok: false, error: "rpc-fail" });
  });

  it("hàng đợi sai dạng: bad-queue", async () => {
    fetchProfile.mockResolvedValue(profileOk);
    rpc.mockResolvedValue({ data: { due: null }, error: null });
    expect(await loadTodaySession()).toEqual({ ok: false, error: "bad-queue" });
  });

  it("RPC ném lỗi mạng: trả ok=false, không văng", async () => {
    fetchProfile.mockResolvedValue(profileOk);
    rpc.mockRejectedValue(new Error("network"));
    expect(await loadTodaySession()).toEqual({ ok: false, error: "network" });
  });
});
