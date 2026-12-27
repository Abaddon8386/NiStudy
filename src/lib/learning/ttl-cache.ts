/**
 * Cache một giá trị tải bất đồng bộ: promise dùng chung (lời gọi đồng thời chỉ fetch một lần),
 * chỉ giữ kết quả thành công; lỗi thì xóa để lần sau thử lại; hết hạn sau `ttlMs`.
 */
export function createTtlCache<T>(fetcher: () => Promise<T>, ttlMs: number, now: () => number = Date.now) {
  let entry: { promise: Promise<T>; at: number } | null = null;
  return {
    get(): Promise<T> {
      if (entry && now() - entry.at < ttlMs) return entry.promise;
      const mine = { promise: fetcher(), at: now() };
      entry = mine;
      mine.promise.catch(() => {
        if (entry === mine) entry = null;
      });
      return mine.promise;
    },
    reset() {
      entry = null;
    },
  };
}
