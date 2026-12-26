import type { StorageLike } from "@/lib/mock-test/storage";

/** Câu trả lời sai lưu cục bộ để ôn lại (không ghi DB, không XP, không vào FSRS). */
export const MISTAKES_PREFIX = "nihongo:mistakes:";
export const MISTAKES_MAX = 100;
/** Số lần đúng liên tiếp trong phần ôn lại để gỡ khỏi danh sách. */
export const MISTAKE_CLEAR_STREAK = 2;
export const MISTAKE_SESSION_SIZE = 10;

export type MistakeSource = "quiz" | "grammar" | "mock";
/** ja: chữ Nhật lớn; vi: chữ Việt; ruby: `漢字[かな]`; cloze: câu có chỗ trống `＿＿`. */
export type MistakeStemKind = "ja" | "vi" | "ruby" | "cloze";

export interface Mistake {
  /** Ổn định theo câu hỏi: cùng câu sai lại thì cập nhật mục cũ, không nhân bản. */
  id: string;
  source: MistakeSource;
  instruction: string;
  stem: string;
  stemKind: MistakeStemKind;
  stemNote: string | null;
  /** Đoạn đọc kèm câu hỏi (dạng ruby), nếu có. */
  context: string | null;
  options: string[];
  optionsLang: "ja" | "vi";
  correct: number;
  explain: string | null;
  translation: string | null;
  /** Từ đúng để điền vào chỗ trống (markup ruby `漢字[かな]`), chỉ có ở câu điền chỗ trống. */
  fill?: string;
  href: string;
  hrefLabel: string;
  /** Lần sai gần nhất (ms). */
  wrongAt: number;
  /** Lần ôn lại gần nhất (ms), null nếu chưa ôn. */
  reviewedAt: number | null;
  wrongCount: number;
  /** Số lần đúng liên tiếp trong phần ôn lại. */
  streak: number;
}

export type MistakeInput = Omit<Mistake, "wrongAt" | "reviewedAt" | "wrongCount" | "streak">;

export const mistakesKey = (userId: string) => `${MISTAKES_PREFIX}${userId}`;

const isStr = (v: unknown): v is string => typeof v === "string";
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const strOrNull = (v: unknown) => (isStr(v) ? v : null);

/** Chỉ nhận đường dẫn nội bộ (bắt đầu bằng một dấu /, không phải //host hay \\). */
export const isSafeHref = (h: string) => h.startsWith("/") && !h.startsWith("//") && !h.includes("\\");

/** Mục hỏng hoặc không dựng lại được câu hỏi thì bỏ. */
export function parseMistake(v: unknown): Mistake | null {
  const o = v as Partial<Mistake> | null;
  if (!o || typeof o !== "object") return null;
  if (!isStr(o.id) || !o.id || !isStr(o.stem) || !isStr(o.instruction) || !isStr(o.href) || !isSafeHref(o.href)) return null;
  if (o.source !== "quiz" && o.source !== "grammar" && o.source !== "mock") return null;
  if (o.stemKind !== "ja" && o.stemKind !== "vi" && o.stemKind !== "ruby" && o.stemKind !== "cloze") return null;
  if (!Array.isArray(o.options) || o.options.length < 2 || !o.options.every(isStr)) return null;
  if (!Number.isInteger(o.correct) || (o.correct as number) < 0 || (o.correct as number) >= o.options.length) return null;
  if (!isNum(o.wrongAt)) return null;
  return {
    id: o.id,
    source: o.source,
    instruction: o.instruction,
    stem: o.stem,
    stemKind: o.stemKind,
    stemNote: strOrNull(o.stemNote),
    context: strOrNull(o.context),
    options: o.options,
    optionsLang: o.optionsLang === "vi" ? "vi" : "ja",
    correct: o.correct as number,
    explain: strOrNull(o.explain),
    translation: strOrNull(o.translation),
    ...(isStr(o.fill) && o.fill ? { fill: o.fill } : {}),
    href: o.href,
    hrefLabel: isStr(o.hrefLabel) ? o.hrefLabel : "Xem bài học",
    wrongAt: o.wrongAt,
    reviewedAt: isNum(o.reviewedAt) ? o.reviewedAt : null,
    wrongCount: isNum(o.wrongCount) && o.wrongCount >= 1 ? Math.floor(o.wrongCount) : 1,
    streak: isNum(o.streak) && o.streak >= 0 ? Math.floor(o.streak) : 0,
  };
}

/** Giữ tối đa MISTAKES_MAX mục mới nhất (theo `wrongAt`), thứ tự lưu giữ nguyên. */
function cap(list: Mistake[]): Mistake[] {
  if (list.length <= MISTAKES_MAX) return list;
  const drop = new Set(
    list
      .map((m, i) => ({ i, t: m.wrongAt }))
      .sort((a, b) => a.t - b.t || a.i - b.i)
      .slice(0, list.length - MISTAKES_MAX)
      .map((x) => x.i),
  );
  return list.filter((_, i) => !drop.has(i));
}

/** Thêm các câu vừa sai: câu đã có thì tăng số lần sai, đặt lại chuỗi đúng; trần 100 mục (bỏ mục cũ nhất). */
export function addMistakes(list: readonly Mistake[], inputs: readonly MistakeInput[], now: number): Mistake[] {
  const out = list.slice();
  for (const inp of inputs) {
    const at = out.findIndex((m) => m.id === inp.id);
    if (at >= 0) out[at] = { ...inp, wrongAt: now, reviewedAt: out[at].reviewedAt, wrongCount: out[at].wrongCount + 1, streak: 0 };
    else out.push({ ...inp, wrongAt: now, reviewedAt: null, wrongCount: 1, streak: 0 });
  }
  return cap(out);
}

/** Ghi kết quả một câu trong phần ôn lại. Đúng đủ 2 lần liên tiếp thì gỡ; sai thì tăng số lần sai và đặt lại chuỗi. */
export function recordReview(
  list: readonly Mistake[],
  id: string,
  correct: boolean,
  now: number,
): { list: Mistake[]; removed: boolean } {
  const at = list.findIndex((m) => m.id === id);
  if (at < 0) return { list: list.slice(), removed: false };
  const m = list[at];
  if (correct && m.streak + 1 >= MISTAKE_CLEAR_STREAK) return { list: list.filter((_, i) => i !== at), removed: true };
  const next: Mistake = correct
    ? { ...m, streak: m.streak + 1, reviewedAt: now }
    : { ...m, streak: 0, wrongCount: m.wrongCount + 1, wrongAt: now, reviewedAt: now };
  return { list: list.map((x, i) => (i === at ? next : x)), removed: false };
}

/** Chọn tối đa `size` câu cho một lượt: sai nhiều trước, rồi câu lâu chưa ôn (chưa ôn lần nào tính theo lần sai). */
export function pickSession(list: readonly Mistake[], size = MISTAKE_SESSION_SIZE): Mistake[] {
  return list
    .slice()
    .sort((a, b) => b.wrongCount - a.wrongCount || (a.reviewedAt ?? a.wrongAt) - (b.reviewedAt ?? b.wrongAt) || (a.id < b.id ? -1 : 1))
    .slice(0, size);
}

export function loadMistakes(storage: StorageLike | null, userId: string): Mistake[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(mistakesKey(userId));
    const arr: unknown = raw === null ? null : JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return cap(arr.map(parseMistake).filter((m): m is Mistake => m !== null));
  } catch {
    return [];
  }
}

function tryWrite(storage: StorageLike, userId: string, list: readonly Mistake[]): boolean {
  try {
    if (list.length === 0) storage.removeItem(mistakesKey(userId));
    else storage.setItem(mistakesKey(userId), JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/**
 * Lưu danh sách. Hết dung lượng (QuotaExceededError) thì tiết kiệm dần: bỏ đoạn văn (`context`) của các mục cũ nhất,
 * rồi bỏ dần mục cũ nhất, đến khi ghi được. Trả false nếu vẫn không ghi được.
 */
export function saveMistakes(storage: StorageLike | null, userId: string, list: readonly Mistake[]): boolean {
  if (!storage) return false;
  if (tryWrite(storage, userId, list)) return true;
  const cur = list.slice();
  const oldest = cur.map((_, i) => i).sort((a, b) => cur[a].wrongAt - cur[b].wrongAt || a - b);
  for (const i of oldest) {
    if (cur[i].context === null) continue;
    cur[i] = { ...cur[i], context: null };
    if (tryWrite(storage, userId, cur)) return true;
  }
  let rest = oldest.map((i) => cur[i]); // cũ nhất trước
  while (rest.length > 1) {
    rest = rest.slice(1);
    const keep = new Set(rest.map((m) => m.id));
    if (tryWrite(storage, userId, cur.filter((m) => keep.has(m.id)))) return true;
  }
  return false;
}
