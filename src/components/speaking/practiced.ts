/** Câu "đã luyện" của /noi: chỉ lưu cục bộ (localStorage), theo người dùng và bài. Không gửi lên máy chủ. */

export const practicedKey = (userId: string, passageId: string) => `nihongo:noi-practiced:${userId}:${passageId}`;

/** Đọc chuỗi JSON thành dãy chỉ số câu hợp lệ (số nguyên >= 0, không trùng, tăng dần); sai dạng thì rỗng. */
export function parsePracticed(raw: string | null): number[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    const ok = v.filter((n): n is number => Number.isInteger(n) && n >= 0);
    return [...new Set(ok)].sort((a, b) => a - b);
  } catch {
    return [];
  }
}

export function readPracticed(userId: string, passageId: string): number[] {
  try {
    return parsePracticed(localStorage.getItem(practicedKey(userId, passageId)));
  } catch {
    return [];
  }
}

/** Bật/tắt dấu "đã luyện" cho một câu; trả dãy mới (chỉ đổi trong phiên nếu không ghi được). */
export function setPracticed(userId: string, passageId: string, line: number, on: boolean): number[] {
  const set = new Set(readPracticed(userId, passageId));
  if (on) set.add(line);
  else set.delete(line);
  const next = [...set].sort((a, b) => a - b);
  try {
    localStorage.setItem(practicedKey(userId, passageId), JSON.stringify(next));
  } catch {
    /* không ghi được */
  }
  return next;
}

/** Xóa mọi dấu "đã luyện" của một người dùng (đăng xuất/xóa tài khoản dọn qua clearLocalData). */
export function clearPracticedForUser(userId: string): void {
  try {
    const prefix = `nihongo:noi-practiced:${userId}:`;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith(prefix)) localStorage.removeItem(k);
    }
  } catch {
    /* bỏ qua */
  }
}
