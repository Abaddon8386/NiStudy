/**
 * Nạp client Supabase khi cần (gửi form, kiểm phiên) thay vì gói vào JS đầu trang: thư viện này ~65KB nén
 * và các trang công khai chỉ dùng nó sau thao tác của người dùng. Cùng hành vi với `createClient()`.
 */
export async function loadClient() {
  const { createClient } = await import("./client");
  return createClient();
}

/** Nạp sẵn chunk khi người dùng bắt đầu nhập form, để lúc bấm gửi không phải chờ tải thêm. */
export function warmClient() {
  void import("./client");
}
