"use client";

import { useSyncExternalStore } from "react";
import { ReviewOutbox, settleOutbox } from "@/lib/domain/review-outbox";
import { idbOutboxStore } from "@/lib/offline/db";
import { createClient } from "@/lib/supabase/client";
import { submitReviews } from "./api";

/**
 * Hàng chờ dùng chung cả ứng dụng (singleton) để việc gửi tiếp tục khi người dùng rời màn phiên ôn.
 * Mỗi lượt gắn userId; chỉ lượt của người dùng đang đăng nhập được gửi. Bản bền nằm trong IndexedDB
 * (FR-27): `hydrateOutbox` nạp lại lượt của người dùng hiện tại khi mở app và khi có mạng lại.
 * Bộ nhớ xóa khi đăng xuất (`clearOutbox`); kho bền do `clearLocalData` xóa.
 */
const listeners = new Set<() => void>();
let outbox: ReviewOutbox | undefined;

/** string: đã đăng nhập; null: chắc chắn không có phiên; undefined: chưa rõ (getSession lỗi, ví dụ offline lúc token hết hạn). */
async function currentUserId(): Promise<string | null | undefined> {
  const { data, error } = await createClient().auth.getSession();
  if (error && !data.session) return undefined;
  return data.session?.user.id ?? null;
}

export function getOutbox(): ReviewOutbox {
  if (!outbox) {
    outbox = new ReviewOutbox(submitReviews, {
      onChange: () => listeners.forEach((l) => l()),
      currentUser: currentUserId,
      store: idbOutboxStore,
    });
    if (typeof window !== "undefined") {
      window.addEventListener("online", () => void hydrateOutbox(true));
    }
  }
  return outbox;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/**
 * Nạp lượt chưa gửi của người dùng hiện tại từ IndexedDB vào hàng chờ và thử gửi (FR-27).
 * `userId` đã biết (từ AuthGuard) thì không đọc phiên: offline lúc token hết hạn getSession chờ làm mới tới ~25s.
 */
export async function hydrateOutbox(force = false, userId?: string | null): Promise<void> {
  try {
    const id = userId ?? (await currentUserId());
    if (id) await getOutbox().hydrate(id, force);
  } catch (e) {
    console.warn("outbox: không nạp lại được", e);
  }
}

/** Đang có lỗi gửi liên tiếp (FR-26). */
export function useOutboxFailing(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => getOutbox().failing,
    () => false,
  );
}

/** Số lượt bị máy chủ từ chối (không lưu được) chưa được người dùng đóng thông báo. */
export function useRejectedCount(): number {
  return useSyncExternalStore(
    subscribe,
    () => getOutbox().rejectedCount,
    () => 0,
  );
}

export function dismissRejected(): void {
  outbox?.dismissRejected();
}

/** Số lượt chưa gửi và chưa có bản bền (để cảnh báo khi đóng tab). */
export function useUnpersistedCount(): number {
  return useSyncExternalStore(
    subscribe,
    () => getOutbox().unpersistedCount,
    () => 0,
  );
}

/** Số lượt chưa gửi, cập nhật khi hàng chờ đổi. */
export function usePendingCount(): number {
  return useSyncExternalStore(
    subscribe,
    () => getOutbox().size,
    () => 0,
  );
}

/** Xóa hàng chờ trong bộ nhớ (đăng xuất, xóa dữ liệu cục bộ). Không tạo hàng chờ mới nếu chưa có. */
export function clearOutbox(): void {
  outbox?.clear();
}

/** Số lượt chưa gửi hiện tại (đọc tức thời, dùng trong sự kiện). */
export function pendingNow(): number {
  return outbox?.size ?? 0;
}

/** Thử gửi một lần ngay (bỏ qua backoff). */
export async function flushOutbox(): Promise<void> {
  if (outbox) await outbox.flush(true);
}

/** Chờ (tối đa 3 giây) gửi nốt lượt còn trong hàng chờ trước khi tải hàng đợi hôm nay; xem `settleOutbox`. */
export async function settleOutboxBeforeLoad(): Promise<void> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  await hydrateOutbox(); // nạp lượt còn trong IndexedDB nếu guard chưa kịp nạp
  if (outbox) await settleOutbox(outbox, typeof navigator === "undefined" || navigator.onLine);
}
