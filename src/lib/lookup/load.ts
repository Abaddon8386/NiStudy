import { loadQuizData } from "@/lib/learning/quiz";
import { buildLookupIndex, type LookupIndex } from "./lookup";

let cached: LookupIndex | null = null;
let inflight: Promise<LookupIndex | null> | null = null;

/** Chỉ tải khi gọi lần đầu; cache cho cả phiên trang. Lỗi/offline trả null và không cache (gọi lại để thử lại). */
export function getLookupIndex(): Promise<LookupIndex | null> {
  if (cached) return Promise.resolve(cached);
  inflight ??= loadQuizData()
    .then((r) => {
      if (!r.ok) return null;
      cached = buildLookupIndex(r.data.pool);
      return cached;
    })
    .catch(() => null)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Chỉ dùng trong test. */
export function resetLookupCache() {
  cached = null;
  inflight = null;
}
