import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchProfile = vi.fn();
const rpc = vi.fn();
vi.mock("@/lib/profile/settings", () => ({ fetchProfile: () => fetchProfile() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc }) }));

import { loadTodaySession } from "./api";

const profileOk = { ok: true, data: { email: "a@b.c", profile: { newPerDay: 10, knowsKana: false, level: "N5" } } };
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
    expect(await p).toEqual({ ok: true, cards: [], level: "N5", levelExhausted: true });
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

  it("còn thẻ mới chưa học: levelExhausted=false", async () => {
    fetchProfile.mockResolvedValue(profileOk);
    rpc.mockResolvedValue({
      data: { due: [], new_candidates: [{ card: { id: "vocab:1", kind: "vocab", level: "N5" }, details: null }], new_done_today: 0 },
      error: null,
    });
    const r = await loadTodaySession();
    expect(r).toMatchObject({ ok: true, level: "N5", levelExhausted: false });
  });

  it("hết thẻ mới ở N4: level N4, levelExhausted=true", async () => {
    fetchProfile.mockResolvedValue({
      ok: true,
      data: { email: "a@b.c", profile: { newPerDay: 10, knowsKana: true, level: "N4" } },
    });
    rpc.mockResolvedValue({ data: { due: [], new_candidates: [], new_done_today: 10 }, error: null });
    expect(await loadTodaySession()).toMatchObject({ ok: true, level: "N4", levelExhausted: true });
  });
});
