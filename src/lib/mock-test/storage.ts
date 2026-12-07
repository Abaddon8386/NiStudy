import type { Answers, MockLevel, SectionId } from "./types";

/** Mọi khóa localStorage của thi thử bắt đầu bằng tiền tố này (đăng xuất/xóa tài khoản xóa theo tiền tố). */
export const MOCK_STORAGE_PREFIX = "nihongo:mock-test:";
export const HISTORY_MAX = 10;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** localStorage của trình duyệt, hoặc null khi không dùng được (chế độ riêng tư, SSR). */
export function browserStorage(): StorageLike | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export interface MockProgress {
  v: 1;
  level: MockLevel;
  seed: string;
  startedAt: number;
  answers: Answers;
  /** Số lần đã phát mỗi bài nghe. */
  plays: Record<string, number>;
  /** Chỉ số phần đang xem. */
  section: number;
  /** Chữ ký đề lúc bắt đầu (`testSignature`); thiếu = bản cũ, coi như không khớp. */
  sig?: string;
}

export interface HistoryEntry {
  level: MockLevel;
  seed: string;
  startedAt: number;
  finishedAt: number;
  answers: Answers;
  plays: Record<string, number>;
  correct: number;
  total: number;
  timedOut: boolean;
  sections: { id: SectionId; correct: number; total: number }[];
  /** Chữ ký đề lúc nộp (`testSignature`); thiếu = bản cũ, chỉ hiện điểm, không xem lại chi tiết. */
  sig?: string;
}

export const progressKey = (userId: string) => `${MOCK_STORAGE_PREFIX}progress:${userId}`;
export const historyKey = (userId: string) => `${MOCK_STORAGE_PREFIX}history:${userId}`;

const isLevel = (v: unknown): v is MockLevel => v === "N5" || v === "N4";
const isRecordOfInts = (v: unknown): v is Record<string, number> =>
  typeof v === "object" &&
  v !== null &&
  !Array.isArray(v) &&
  Object.values(v).every((n) => typeof n === "number" && Number.isInteger(n) && n >= 0);

function read(storage: StorageLike | null, key: string): unknown {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}
function write(storage: StorageLike | null, key: string, value: unknown): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function parseProgress(v: unknown): MockProgress | null {
  const o = v as Partial<MockProgress> | null;
  if (!o || typeof o !== "object" || o.v !== 1) return null;
  if (!isLevel(o.level) || typeof o.seed !== "string" || !o.seed) return null;
  if (typeof o.startedAt !== "number" || !Number.isFinite(o.startedAt)) return null;
  if (!isRecordOfInts(o.answers) || !isRecordOfInts(o.plays)) return null;
  const section = typeof o.section === "number" && Number.isInteger(o.section) && o.section >= 0 ? o.section : 0;
  return {
    v: 1,
    level: o.level,
    seed: o.seed,
    startedAt: o.startedAt,
    answers: o.answers,
    plays: o.plays,
    section,
    ...(typeof o.sig === "string" && o.sig ? { sig: o.sig } : {}),
  };
}

export function loadProgress(storage: StorageLike | null, userId: string): MockProgress | null {
  return parseProgress(read(storage, progressKey(userId)));
}
export function saveProgress(storage: StorageLike | null, userId: string, p: MockProgress): boolean {
  return write(storage, progressKey(userId), p);
}
export function clearProgress(storage: StorageLike | null, userId: string): void {
  try {
    storage?.removeItem(progressKey(userId));
  } catch {
    /* bỏ qua */
  }
}

function parseEntry(v: unknown): HistoryEntry | null {
  const o = v as Partial<HistoryEntry> | null;
  if (!o || typeof o !== "object") return null;
  if (!isLevel(o.level) || typeof o.seed !== "string" || !o.seed) return null;
  if (typeof o.startedAt !== "number" || typeof o.finishedAt !== "number") return null;
  if (typeof o.correct !== "number" || typeof o.total !== "number") return null;
  if (!isRecordOfInts(o.answers) || !isRecordOfInts(o.plays)) return null;
  if (!Array.isArray(o.sections)) return null;
  const sections = o.sections.filter(
    (s): s is HistoryEntry["sections"][number] =>
      !!s && typeof s.id === "string" && typeof s.correct === "number" && typeof s.total === "number",
  );
  return {
    level: o.level,
    seed: o.seed,
    startedAt: o.startedAt,
    finishedAt: o.finishedAt,
    answers: o.answers,
    plays: o.plays,
    correct: o.correct,
    total: o.total,
    timedOut: o.timedOut === true,
    sections,
    ...(typeof o.sig === "string" && o.sig ? { sig: o.sig } : {}),
  };
}

/** Mới nhất trước; mục hỏng bị bỏ qua. */
export function loadHistory(storage: StorageLike | null, userId: string): HistoryEntry[] {
  const raw = read(storage, historyKey(userId));
  if (!Array.isArray(raw)) return [];
  return raw
    .map(parseEntry)
    .filter((e): e is HistoryEntry => e !== null)
    .slice(0, HISTORY_MAX);
}

/** Thêm lên đầu, giữ tối đa 10; trả danh sách mới (kể cả khi không ghi được). */
export function addHistory(storage: StorageLike | null, userId: string, entry: HistoryEntry): HistoryEntry[] {
  const next = [entry, ...loadHistory(storage, userId)].slice(0, HISTORY_MAX);
  write(storage, historyKey(userId), next);
  return next;
}
