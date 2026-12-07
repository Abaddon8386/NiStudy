import { describe, expect, it } from "vitest";
import { planStaleCards } from "../../scripts/data/lib/import-plan.mjs";

const b = (id: string, kind: string, level: string | null) => ({ id, kind, level, published: true });

describe("planStaleCards", () => {
  const build = [b("vocab:1", "vocab", "N5"), b("kana:a", "kana", null)];

  it("thẻ có trong build thì giữ nguyên", () => {
    const r = planStaleCards(build, [b("vocab:1", "vocab", "N5"), b("kana:a", "kana", null)]);
    expect(r).toEqual({ stale: [], toUnpublish: [] });
  });

  it("thẻ bị rút khỏi build: published thì bị gỡ, đã nháp thì chỉ tính stale", () => {
    const r = planStaleCards(build, [
      b("vocab:2", "vocab", "N5"),
      { id: "vocab:3", kind: "vocab", level: "N5", published: false },
    ]);
    expect(r.stale).toEqual(["vocab:2", "vocab:3"]);
    expect(r.toUnpublish).toEqual(["vocab:2"]);
  });

  it("không đụng cặp (kind, level) không có trong build", () => {
    const r = planStaleCards(build, [b("vocab:n4", "vocab", "N4"), b("grammar:1", "grammar", "N5")]);
    expect(r).toEqual({ stale: [], toUnpublish: [] });
  });
});
