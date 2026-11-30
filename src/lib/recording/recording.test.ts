import { describe, expect, it } from "vitest";
import { MAX_RECORDINGS, keysToEvict } from "./limit";
import { recordingKey, userIdOfKey } from "./key";
import { upgradeNihongoDb } from "@/lib/offline/db";

describe("recordingKey", () => {
  it("ghép userId|source|itemId|lineIndex và tách lại userId", () => {
    const k = recordingKey("u-1", "noi", "nghe-n5-a", 2);
    expect(k).toBe("u-1|noi|nghe-n5-a|2");
    expect(userIdOfKey(k)).toBe("u-1");
  });
  it("ký tự | trong id không làm lệch khóa", () => {
    expect(recordingKey("u", "kaiwa", "a|b", 0).split("|")).toHaveLength(4);
  });
  it("khóa lạ không có userId", () => {
    expect(userIdOfKey("")).toBeNull();
    expect(userIdOfKey("abc")).toBeNull();
  });
});

describe("keysToEvict", () => {
  const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ key: `k${i}`, createdAt: 1000 - i })); // k(n-1) cũ nhất? createdAt nhỏ nhất = cuối
  it("không xóa khi chưa vượt giới hạn", () => {
    expect(keysToEvict(rows(MAX_RECORDINGS))).toEqual([]);
  });
  it("vượt thì xóa bản cũ nhất (createdAt nhỏ nhất)", () => {
    expect(MAX_RECORDINGS).toBe(60);
    expect(keysToEvict(rows(61))).toEqual(["k60"]);
    expect(keysToEvict(rows(63))).toEqual(["k62", "k61", "k60"]);
  });
  it("giới hạn tùy chỉnh", () => {
    expect(
      keysToEvict(
        [
          { key: "a", createdAt: 5 },
          { key: "b", createdAt: 1 },
          { key: "c", createdAt: 3 },
        ],
        2,
      ),
    ).toEqual(["b"]);
  });
});

describe("upgradeNihongoDb", () => {
  function fakeDb() {
    const created: { name: string; opts: unknown; indexes: string[] }[] = [];
    const db = {
      createObjectStore(name: string, opts: unknown) {
        const s = { name, opts, indexes: [] as string[] };
        created.push(s);
        return { createIndex: (n: string) => void s.indexes.push(n) };
      },
    };
    return { db: db as never, created };
  }
  it("DB mới (v0) tạo đủ outbox, session, recordings", () => {
    const { db, created } = fakeDb();
    upgradeNihongoDb(db, 0);
    expect(created.map((s) => s.name)).toEqual(["outbox", "session", "recordings"]);
  });
  it("v1 -> v2 chỉ thêm recordings, không đụng store cũ", () => {
    const { db, created } = fakeDb();
    upgradeNihongoDb(db, 1);
    expect(created.map((s) => s.name)).toEqual(["recordings"]);
    expect(created[0].indexes).toEqual(["userId"]);
  });
  it("v2 không làm gì", () => {
    const { db, created } = fakeDb();
    upgradeNihongoDb(db, 2);
    expect(created).toEqual([]);
  });
});
