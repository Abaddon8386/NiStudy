import { clearOutbox } from "@/lib/learning/outbox";
import { KAIWA_DONE_PREFIX } from "@/lib/learning/kaiwa";
import { gamesStorageKey } from "@/lib/games/records";
import { MISTAKES_PREFIX } from "@/lib/mistakes/mistakes";
import { skillDayKey } from "@/lib/learning/skill-day";
import { savedKey } from "@/lib/saved/saved";
import { MOCK_STORAGE_PREFIX } from "@/lib/mock-test/storage";
import { ONBOARDED_MARK_PREFIX } from "@/lib/profile/onboarded-mark";
import { deleteUserData } from "./db";

const HOME_STAMPED_PREFIX = "nihongo:home-stamped:";
const NOI_PRACTICED_PREFIX = "nihongo:noi-practiced:";
export const STREAK_MILESTONES_PREFIX = "nihongo:streak-milestones:";

/**
 * Xóa dữ liệu cục bộ của MỘT tài khoản khi đăng xuất / xóa tài khoản (FR-03, FR-30).
 * Nơi gọi phải cảnh báo/gửi hàng chờ lượt ôn trước (xem SignOutButton) và lấy `userId` TRƯỚC khi đăng xuất.
 * Xóa hàng chờ trong bộ nhớ, sessionStorage, khóa localStorage gắn userId và các bản ghi IndexedDB
 * (lượt chưa gửi, snapshot phiên ôn, bản ghi âm) có đúng `userId` đó. Dữ liệu của tài khoản khác dùng chung máy giữ nguyên.
 * Chưa biết `userId` (null/undefined) thì chỉ dọn phần trong bộ nhớ và sessionStorage: ưu tiên không xóa nhầm dữ liệu người khác.
 */
export async function clearLocalData(userId?: string | null): Promise<void> {
  clearOutbox();
  if (userId) {
    try {
      // Khóa localStorage gắn userId: dấu "đã luyện" của /noi, tiến độ kaiwa, thi thử (bài đang làm + lịch sử), kỷ lục Luyện từ, từ đã lưu, dấu Khởi đầu, dấu triện trang chính, dấu kỹ năng đã luyện trong ngày.
      // Tùy chọn thiết bị dùng chung (auto-speak, voice, voice-style, voice-per-speaker, voice-cast, reading-*, listening-*, quiz-mode) được giữ.
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (
          k.startsWith(`${NOI_PRACTICED_PREFIX}${userId}:`) ||
          k === `${KAIWA_DONE_PREFIX}${userId}` ||
          k === `${ONBOARDED_MARK_PREFIX}${userId}` ||
          k === `${HOME_STAMPED_PREFIX}${userId}` ||
          k === `${MISTAKES_PREFIX}${userId}` ||
          k === gamesStorageKey(userId) ||
          k === savedKey(userId) ||
          k === skillDayKey(userId) ||
          k === `${STREAK_MILESTONES_PREFIX}${userId}` ||
          (k.startsWith(MOCK_STORAGE_PREFIX) && k.endsWith(`:${userId}`))
        )
          localStorage.removeItem(k);
      }
    } catch {
      /* bỏ qua */
    }
  }
  try {
    sessionStorage.clear();
  } catch {
    /* bỏ qua */
  }
  if (userId) {
    try {
      await deleteUserData(userId);
    } catch {
      /* bỏ qua */
    }
  }
}
