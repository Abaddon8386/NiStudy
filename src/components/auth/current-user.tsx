"use client";

import { createContext, useContext } from "react";

/**
 * Id người dùng mà AuthGuard đã xác nhận (phiên thật) hoặc chấp nhận khi offline (dấu Khởi đầu duy nhất trên máy).
 * Trang con dùng cho dữ liệu cục bộ (hàng chờ, snapshot phiên ôn) thay vì gọi getSession: khi token hết hạn mà
 * offline, getSession trả null. Không dùng để cấp quyền: mọi ghi lên máy chủ vẫn cần phiên thật.
 */
export const CurrentUserContext = createContext<string | null>(null);

export function useCurrentUserId(): string | null {
  return useContext(CurrentUserContext);
}
