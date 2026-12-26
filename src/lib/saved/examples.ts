import { createClient } from "@/lib/supabase/client";

export interface SavedExample {
  ja: string;
  vi: string;
}
interface Row {
  card_id: string;
  example_ja: string | null;
  example_vi: string | null;
}

export const EXAMPLE_BATCH = 100;
const TIMEOUT_MS = 10_000;

/** Chia danh sách thành các lô tối đa `size` phần tử. */
export function chunk<T>(list: readonly T[], size = EXAMPLE_BATCH): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** Chỉ giữ dòng có câu ví dụ tiếng Nhật. */
export function rowsToExamples(rows: readonly Row[]): Map<string, SavedExample> {
  const m = new Map<string, SavedExample>();
  for (const r of rows) if (r.example_ja) m.set(r.card_id, { ja: r.example_ja, vi: r.example_vi ?? "" });
  return m;
}

/** Tải câu ví dụ cho các id vocab. Không ném lỗi; lỗi/offline/quá giờ ở bất kỳ lô nào thì trả null để thử lại sau. */
export async function loadSavedExamples(ids: readonly string[]): Promise<Map<string, SavedExample> | null> {
  const out = new Map<string, SavedExample>();
  if (ids.length === 0) return out;
  try {
    const db = createClient();
    const parts = await Promise.all(
      chunk(ids).map(async (batch) => {
        const { data, error } = await db
          .from("vocab_details")
          .select("card_id,example_ja,example_vi")
          .in("card_id", batch)
          .abortSignal(AbortSignal.timeout(TIMEOUT_MS));
        if (error || !data) throw new Error("saved-examples");
        return data as Row[];
      }),
    );
    for (const rows of parts) for (const [k, v] of rowsToExamples(rows)) out.set(k, v);
  } catch {
    return null;
  }
  return out;
}
