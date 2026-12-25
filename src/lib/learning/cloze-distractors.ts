import type { ClozeDistractors } from "@/lib/domain/quiz";

/** Tệp do `pnpm data:build` sinh ra; tải lười, không precache (xem src/app/serwist/[path]/route.ts). */
export const CLOZE_DISTRACTORS_URL = "/data/cloze-distractors.json";

let promise: Promise<ClozeDistractors | null> | null = null;
let failedAt = 0;

/** Giữ lại chỉ các mục đúng dạng `[card_id]: [3 chuỗi]` hoặc `null` (câu bị bỏ); trả null nếu không phải object. */
export function parseClozeDistractors(raw: unknown): ClozeDistractors | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: Record<string, string[] | null> = {};
  for (const [id, v] of Object.entries(raw)) {
    if (v === null) out[id] = null;
    else if (Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === "string" && x.trim() !== "")) out[id] = v as string[];
  }
  return out;
}

/**
 * Tải bộ từ nhiễu soạn sẵn một lần (cache theo module). Lỗi tải/offline/JSON hỏng thì null:
 * nơi dùng bỏ qua và chọn nhiễu ngẫu nhiên. Lần lỗi được thử lại sau 30 giây.
 */
export function loadClozeDistractors(): Promise<ClozeDistractors | null> {
  if (promise && (failedAt === 0 || Date.now() - failedAt < 30_000)) return promise;
  failedAt = 0;
  promise = fetch(CLOZE_DISTRACTORS_URL, { signal: AbortSignal.timeout(5000) })
    .then((r) => (r.ok ? (r.json() as Promise<unknown>) : null))
    .then((j) => {
      const m = parseClozeDistractors(j);
      if (!m) failedAt = Date.now();
      return m;
    })
    .catch(() => {
      failedAt = Date.now();
      return null;
    });
  return promise;
}

/** CHỈ CHO TEST. */
export function resetClozeDistractorsForTest() {
  promise = null;
  failedAt = 0;
}
