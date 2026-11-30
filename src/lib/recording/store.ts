import {
  deleteRecordingRow,
  deleteRecordingsForUser,
  getRecordingRow,
  listRecordingKeys,
  putRecordingRow,
} from "@/lib/offline/db";
import { userIdOfKey } from "./key";

export interface SavedRecording {
  blob: Blob;
  mimeType: string;
  durationMs: number;
  createdAt: number;
}

/** Lưu (đè) bản ghi cho `key`; vượt giới hạn thì xóa bản cũ nhất của cùng người dùng. Lỗi: ném. */
export async function saveRecording(
  key: string,
  blob: Blob,
  meta: { mimeType?: string; durationMs: number },
): Promise<void> {
  const userId = userIdOfKey(key);
  if (!userId) throw new Error("recording key không hợp lệ");
  await putRecordingRow({
    key,
    userId,
    blob,
    mimeType: meta.mimeType || blob.type || "audio/webm",
    durationMs: meta.durationMs,
    createdAt: Date.now(),
  });
}

/** Bản ghi đã lưu; không có hoặc IndexedDB lỗi thì null. */
export async function getRecording(key: string): Promise<SavedRecording | null> {
  try {
    const r = await getRecordingRow(key);
    return r ? { blob: r.blob, mimeType: r.mimeType, durationMs: r.durationMs, createdAt: r.createdAt } : null;
  } catch {
    return null;
  }
}

export async function deleteRecording(key: string): Promise<void> {
  await deleteRecordingRow(key);
}

/** Xóa mọi bản ghi của một người dùng (Cài đặt, đăng xuất, xóa tài khoản). */
export async function clearRecordingsForUser(userId: string): Promise<void> {
  await deleteRecordingsForUser(userId);
}

/** Số bản ghi của người dùng; lỗi IndexedDB thì 0. */
export async function countRecordings(userId: string): Promise<number> {
  try {
    return (await listRecordingKeys(userId)).length;
  } catch {
    return 0;
  }
}

/** Các `lineIndex` đã có bản ghi cho một bài (để hiện dấu "đã ghi"). */
export async function listRecordedLines(userId: string, source: string, itemId: string): Promise<number[]> {
  try {
    const prefix = `${userId}|${source}|${itemId}|`;
    return (await listRecordingKeys(userId))
      .filter((k) => k.startsWith(prefix))
      .map((k) => Number(k.slice(prefix.length)))
      .filter((n) => Number.isInteger(n));
  } catch {
    return [];
  }
}
