/** Kỷ lục Luyện từ, lưu trên thiết bị theo tài khoản: khóa `nihongo:games:<userId>`. Không ghi lên máy chủ. */
export const GAMES_STORAGE_PREFIX = "nihongo:games:";

export interface GameRecords {
  /** Ghép thẻ: thời gian nhanh nhất (ms) theo "N5:vocab". */
  match: Record<string, number>;
  /** Phản xạ: điểm cao nhất theo "N5:vocab". */
  reflex: Record<string, number>;
}

/** Khóa kỷ lục: toàn cấp "N5:vocab" (giữ nguyên để không mất kỷ lục cũ); lọc theo bài thì thêm id bài "N5:vocab:n5-3". */
export const recordKey = (level: string, kind: string, lessonId?: string | null) => (lessonId ? `${level}:${kind}:${lessonId}` : `${level}:${kind}`);
export const gamesStorageKey = (userId: string) => `${GAMES_STORAGE_PREFIX}${userId}`;

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
function cleanMap(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (v && typeof v === "object") for (const [k, n] of Object.entries(v)) if (isNum(n)) out[k] = n;
  return out;
}

export function readRecords(userId: string | null): GameRecords {
  if (!userId) return { match: {}, reflex: {} };
  try {
    const raw = JSON.parse(localStorage.getItem(gamesStorageKey(userId)) ?? "null") as Partial<GameRecords> | null;
    return { match: cleanMap(raw?.match), reflex: cleanMap(raw?.reflex) };
  } catch {
    return { match: {}, reflex: {} };
  }
}

function write(userId: string, r: GameRecords) {
  try {
    localStorage.setItem(gamesStorageKey(userId), JSON.stringify(r));
  } catch {
    /* không ghi được thì bỏ qua */
  }
}

/** Ghi thời gian ghép; chỉ lưu khi nhanh hơn kỷ lục. `previous` là kỷ lục trước đó (null nếu chưa có). */
export function recordMatch(userId: string | null, key: string, ms: number): { isBest: boolean; previous: number | null } {
  const r = readRecords(userId);
  const previous = r.match[key] ?? null;
  const isBest = previous === null || ms < previous;
  if (isBest && userId) write(userId, { ...r, match: { ...r.match, [key]: ms } });
  return { isBest, previous };
}

/** Ghi điểm phản xạ; chỉ lưu khi cao hơn kỷ lục (điểm 0 không tính). */
export function recordReflex(userId: string | null, key: string, score: number): { isBest: boolean; previous: number | null } {
  const r = readRecords(userId);
  const previous = r.reflex[key] ?? null;
  const isBest = score > 0 && (previous === null || score > previous);
  if (isBest && userId) write(userId, { ...r, reflex: { ...r.reflex, [key]: score } });
  return { isBest, previous };
}
