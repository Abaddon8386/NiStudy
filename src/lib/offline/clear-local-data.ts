import { clearOutbox } from "@/lib/learning/outbox";
import { KAIWA_DONE_PREFIX } from "@/lib/learning/kaiwa";
import { ONBOARDED_MARK_PREFIX } from "@/lib/profile/onboarded-mark";
import { deleteLocalDb } from "./db";

/**
 * Xóa dữ liệu cục bộ của ứng dụng khi đăng xuất / xóa tài khoản (FR-03, FR-30).
 * Nơi gọi phải cảnh báo/gửi hàng chờ lượt ôn trước (xem SignOutButton); hàm này xóa hàng chờ trong bộ nhớ,
 * sessionStorage và xóa hẳn DB IndexedDB `nihongo` (lượt chưa gửi, snapshot phiên ôn, bản ghi âm luyện nói).
 */
export async function clearLocalData(): Promise<void> {
  clearOutbox();
  try {
    // Khóa localStorage gắn userId: dấu "đã luyện" của /noi, tiến độ kaiwa, thi thử, dấu Khởi đầu.
    // Tùy chọn thiết bị dùng chung (auto-speak, reading-*, listening-*, quiz-mode, home-stamped) được giữ.
    // Bản ghi âm nằm trong DB IndexedDB bị xóa bên dưới.
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      // Cũng xóa bài thi thử đang làm và lịch sử thi thử (khóa gắn userId, tiền tố chung).
      // Cả dấu "đã qua Khởi đầu" (khóa gắn userId).
      if (
        k?.startsWith("nihongo:noi-practiced:") ||
        k?.startsWith("nihongo:mock-test:") ||
        k?.startsWith(KAIWA_DONE_PREFIX) ||
        k?.startsWith(ONBOARDED_MARK_PREFIX)
      )
        localStorage.removeItem(k);
    }
  } catch {
    /* bỏ qua */
  }
  try {
    sessionStorage.clear();
  } catch {
    /* bỏ qua */
  }
  try {
    await deleteLocalDb();
  } catch {
    /* bỏ qua */
  }
  try {
    const dbs = (await indexedDB.databases?.()) ?? [];
    await Promise.all(
      dbs
        .filter((db) => db.name?.startsWith("nihongo"))
        .map(
          (db) =>
            new Promise<void>((resolve) => {
              const req = indexedDB.deleteDatabase(db.name as string);
              req.onsuccess = req.onerror = req.onblocked = () => resolve();
            }),
        ),
    );
  } catch {
    /* bỏ qua */
  }
}
