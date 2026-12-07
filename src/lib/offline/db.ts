import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { OutboxStore } from "@/lib/domain/review-outbox";
import type { ReviewPayload } from "@/lib/domain/review";
import type { SessionSnapshot } from "@/lib/domain/session-resume";
import { MAX_RECORDINGS, keysToEvict } from "@/lib/recording/limit";

/**
 * Kho IndexedDB `nihongo` (ADR-0004, FR-27, FR-28, FR-30). Mọi bản ghi có `userId`; đọc luôn lọc theo
 * người dùng hiện tại. Lưu lượt ôn chưa gửi, snapshot phiên ôn và (từ v2) bản ghi âm luyện nói chỉ nằm trên máy.
 */
export const DB_NAME = "nihongo";
export const DB_VERSION = 2;

type OutboxRecord = ReviewPayload & { userId: string };
type SessionRecord = SessionSnapshot & { savedAt: number };

/** Bản ghi âm luyện nói (v2). `key` = `${userId}|${source}|${itemId}|${lineIndex}`. */
export interface RecordingRow {
  key: string;
  userId: string;
  blob: Blob;
  mimeType: string;
  createdAt: number;
  durationMs: number;
}

interface NihongoDB extends DBSchema {
  outbox: { key: string; value: OutboxRecord; indexes: { userId: string } };
  session: { key: string; value: SessionRecord };
  recordings: { key: string; value: RecordingRow; indexes: { userId: string } };
}

/** Nâng cấp theo từng phiên bản; DB v1 đang có giữ nguyên outbox/session, chỉ thêm store mới. */
export function upgradeNihongoDb(db: IDBPDatabase<NihongoDB>, oldVersion: number): void {
  if (oldVersion < 1) {
    db.createObjectStore("outbox", { keyPath: "review_id" }).createIndex("userId", "userId");
    db.createObjectStore("session", { keyPath: "userId" });
  }
  if (oldVersion < 2) {
    db.createObjectStore("recordings", { keyPath: "key" }).createIndex("userId", "userId");
  }
}

let dbPromise: Promise<IDBPDatabase<NihongoDB>> | null = null;

function getDb(): Promise<IDBPDatabase<NihongoDB>> {
  if (!dbPromise) {
    const p = openDB<NihongoDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        upgradeNihongoDb(db, oldVersion);
      },
      // Tab khác xóa/nâng cấp DB: đóng kết nối để không chặn.
      blocking() {
        void p.then((db) => db.close()).catch(() => {});
        if (dbPromise === p) dbPromise = null;
      },
      terminated() {
        if (dbPromise === p) dbPromise = null;
      },
    });
    p.catch(() => {
      if (dbPromise === p) dbPromise = null;
    });
    dbPromise = p;
  }
  return dbPromise;
}

/** Kho bền cho `ReviewOutbox`. */
export const idbOutboxStore: OutboxStore = {
  async persist(userId, p) {
    const db = await getDb();
    await db.put("outbox", { ...p, userId });
  },
  async remove(reviewIds) {
    if (reviewIds.length === 0) return;
    const db = await getDb();
    const tx = db.transaction("outbox", "readwrite");
    await Promise.all([...reviewIds.map((id) => tx.store.delete(id)), tx.done]);
  },
  async loadForUser(userId) {
    const db = await getDb();
    const rows = await db.getAllFromIndex("outbox", "userId", userId);
    return rows.map((r) => {
      const { userId: _u, ...p } = r;
      void _u;
      return p;
    });
  },
};

export async function saveSnapshot(snap: SessionSnapshot): Promise<void> {
  const db = await getDb();
  await db.put("session", { ...snap, savedAt: Date.now() });
}

/** Snapshot phiên của đúng người dùng này (null nếu không có). */
export async function loadSnapshot(userId: string): Promise<SessionSnapshot | null> {
  const db = await getDb();
  const rec = await db.get("session", userId);
  if (!rec || rec.userId !== userId) return null;
  const { savedAt: _s, ...snap } = rec;
  void _s;
  return snap;
}

export async function deleteSnapshot(userId: string): Promise<void> {
  const db = await getDb();
  await db.delete("session", userId);
}

/** Ghi (đè) bản ghi âm; quá `MAX_RECORDINGS` bản của cùng người dùng thì xóa bản cũ nhất. */
export async function putRecordingRow(row: RecordingRow, max = MAX_RECORDINGS): Promise<void> {
  const db = await getDb();
  const tx = db.transaction("recordings", "readwrite");
  await tx.store.put(row);
  const rows = await tx.store.index("userId").getAll(row.userId);
  for (const k of keysToEvict(rows, max)) await tx.store.delete(k);
  await tx.done;
}

export async function getRecordingRow(key: string): Promise<RecordingRow | null> {
  const db = await getDb();
  return (await db.get("recordings", key)) ?? null;
}

export async function deleteRecordingRow(key: string): Promise<void> {
  const db = await getDb();
  await db.delete("recordings", key);
}

/** Khóa các bản ghi của một người dùng (không đọc blob nặng thêm lần nữa). */
export async function listRecordingKeys(userId: string): Promise<string[]> {
  const db = await getDb();
  return (await db.getAllKeysFromIndex("recordings", "userId", userId)) as string[];
}

export async function deleteRecordingsForUser(userId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction("recordings", "readwrite");
  const keys = (await tx.store.index("userId").getAllKeys(userId)) as string[];
  await Promise.all([...keys.map((k) => tx.store.delete(k)), tx.done]);
}

/**
 * Xóa dữ liệu của MỘT người dùng trong mọi store (lượt chưa gửi, snapshot phiên, bản ghi âm). Cả ba store đều có
 * `userId` (outbox/recordings qua index, session là khóa chính) nên bản ghi của tài khoản khác trên cùng máy giữ nguyên.
 * Không xóa DB nên không treo khi tab khác giữ kết nối.
 */
export async function deleteUserData(userId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["outbox", "session", "recordings"], "readwrite");
  const [outboxKeys, recKeys] = await Promise.all([
    tx.objectStore("outbox").index("userId").getAllKeys(userId),
    tx.objectStore("recordings").index("userId").getAllKeys(userId),
  ]);
  await Promise.all([
    ...outboxKeys.map((k) => tx.objectStore("outbox").delete(k)),
    ...recKeys.map((k) => tx.objectStore("recordings").delete(k)),
    tx.objectStore("session").delete(userId),
    tx.done,
  ]);
}
