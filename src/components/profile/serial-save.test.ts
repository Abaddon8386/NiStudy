import { describe, expect, it } from "vitest";
import { createSerialSaver } from "./serial-save";

function deferred() {
  let resolve!: (v: boolean) => void;
  const p = new Promise<boolean>((r) => (resolve = r));
  return { p, resolve };
}

describe("createSerialSaver", () => {
  it("không gửi song song và chỉ gửi giá trị mới nhất sau lượt đang bay", async () => {
    const sent: string[] = [];
    const gates: ReturnType<typeof deferred>[] = [];
    const states: string[] = [];
    const s = createSerialSaver<"level", string>(
      (_k, v) => {
        sent.push(v);
        const d = deferred();
        gates.push(d);
        return d.p;
      },
      (_k, st, v) => states.push(`${st}:${v}`),
    );
    const a = s.save("level", "N5");
    void s.save("level", "N4");
    void s.save("level", "N5b");
    expect(sent).toEqual(["N5"]);
    gates[0].resolve(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(sent).toEqual(["N5", "N5b"]);
    gates[1].resolve(true);
    await a;
    expect(states.at(-1)).toBe("saved:N5b");
    expect(states.filter((x) => x.startsWith("saved"))).toEqual(["saved:N5b"]);
  });

  it("lượt cũ lỗi nhưng đã có giá trị mới thì không báo lỗi; retry gửi giá trị mới nhất", async () => {
    const sent: string[] = [];
    let fail = true;
    const states: string[] = [];
    const s = createSerialSaver<"x", string>(
      async (_k, v) => {
        sent.push(v);
        const ok = !fail;
        fail = false;
        return ok;
      },
      (_k, st, v) => states.push(`${st}:${v}`),
    );
    const a = s.save("x", "1");
    void s.save("x", "2");
    await a;
    expect(sent).toEqual(["1", "2"]);
    expect(states.at(-1)).toBe("saved:2");

    fail = true;
    await s.save("x", "3");
    expect(states.at(-1)).toBe("failed:3");
    s.retry("x");
    await new Promise((r) => setTimeout(r, 0));
    expect(sent.at(-1)).toBe("3");
    expect(states.at(-1)).toBe("saved:3");
  });
});
