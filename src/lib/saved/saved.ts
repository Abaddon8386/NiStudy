import type { StorageLike } from "@/lib/mock-test/storage";

/** Từ/kanji đã lưu, giữ trên thiết bị theo tài khoản (không ghi DB, không XP, không vào FSRS): khóa `nihongo:saved:<userId>`. */
export const SAVED_PREFIX = "nihongo:saved:";
export const SAVED_MAX = 500;

export type SavedKind = "vocab" | "kanji";

export interface SavedItem {
  /** Id thẻ (`vocab:…`, `kanji:…`). */
  id: string;
  kind: SavedKind;
  /** Chữ hiển thị (từ hoặc chữ kanji). */
  text: string;
  /** Cách đọc: kana với từ vựng, âm On/Kun gọn với kanji. */
  reading: string;
  /** Âm Hán Việt chính (kanji), null nếu không có. */
  hanViet: string | null;
  meaning: string;
  level: "N5" | "N4" | null;
  /** Thời điểm lưu (ms). */
  savedAt: number;
}

export type SavedInput = Omit<SavedItem, "savedAt">;

export const savedKey = (userId: string) => `${SAVED_PREFIX}${userId}`;

const isStr = (v: unknown): v is string => typeof v === "string";

/** Mục hỏng thì bỏ (null). */
export function parseSaved(v: unknown): SavedItem | null {
  const o = v as Partial<SavedItem> | null;
  if (!o || typeof o !== "object") return null;
  if (!isStr(o.id) || !o.id || !isStr(o.text) || !o.text) return null;
  if (o.kind !== "vocab" && o.kind !== "kanji") return null;
  if (typeof o.savedAt !== "number" || !Number.isFinite(o.savedAt)) return null;
  return {
    id: o.id,
    kind: o.kind,
    text: o.text,
    reading: isStr(o.reading) ? o.reading : "",
    hanViet: isStr(o.hanViet) && o.hanViet ? o.hanViet : null,
    meaning: isStr(o.meaning) ? o.meaning : "",
    level: o.level === "N5" || o.level === "N4" ? o.level : null,
    savedAt: o.savedAt,
  };
}

/** Đọc danh sách, MỚI NHẤT TRƯỚC. Dữ liệu hỏng/trùng id thì bỏ từng mục, không làm hỏng cả danh sách. */
export function loadSaved(storage: StorageLike | null, userId: string | null): SavedItem[] {
  if (!storage || !userId) return [];
  try {
    const raw = JSON.parse(storage.getItem(savedKey(userId)) ?? "null") as unknown;
    if (!Array.isArray(raw)) return [];
    const seen = new Set<string>();
    const out: SavedItem[] = [];
    for (const r of raw) {
      const it = parseSaved(r);
      if (it && !seen.has(it.id)) {
        seen.add(it.id);
        out.push(it);
      }
    }
    return out.sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

function write(storage: StorageLike | null, userId: string, list: SavedItem[]) {
  try {
    storage?.setItem(savedKey(userId), JSON.stringify(list));
  } catch {
    /* không ghi được thì bỏ qua */
  }
}

export function isSaved(list: readonly SavedItem[], id: string): boolean {
  return list.some((s) => s.id === id);
}

/** Thêm mục (đã có thì giữ nguyên); quá trần thì bỏ mục cũ nhất. Hàm thuần. */
export function addSaved(list: readonly SavedItem[], input: SavedInput, now: number): SavedItem[] {
  if (isSaved(list, input.id)) return [...list];
  const next = [{ ...input, savedAt: now }, ...list].sort((a, b) => b.savedAt - a.savedAt);
  return next.slice(0, SAVED_MAX);
}

export function removeSavedFrom(list: readonly SavedItem[], id: string): SavedItem[] {
  return list.filter((s) => s.id !== id);
}

/** Lưu/bỏ lưu một mục; trả danh sách mới (mới nhất trước). `userId` chưa rõ thì không ghi. */
export function toggleSaved(storage: StorageLike | null, userId: string | null, input: SavedInput, now = Date.now()): SavedItem[] {
  if (!userId) return [];
  const list = loadSaved(storage, userId);
  const next = isSaved(list, input.id) ? removeSavedFrom(list, input.id) : addSaved(list, input, now);
  write(storage, userId, next);
  return next;
}

export function removeSaved(storage: StorageLike | null, userId: string | null, id: string): SavedItem[] {
  if (!userId) return [];
  const next = removeSavedFrom(loadSaved(storage, userId), id);
  write(storage, userId, next);
  return next;
}
