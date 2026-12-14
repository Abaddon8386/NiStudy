export const PAGE_SIZE = 1000;

/** Đọc hết một bảng theo trang (PostgREST mặc định tối đa 1000 hàng mỗi yêu cầu). */
export async function fetchAllPages<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) throw error instanceof Error ? error : new Error("query-failed");
    const rows = data ?? [];
    out.push(...rows);
    if (rows.length < PAGE_SIZE) return out;
  }
}
