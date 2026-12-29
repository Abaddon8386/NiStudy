/**
 * Chuỗi ghi/xóa snapshot phiên ôn và dấu "phiên đã xong". Ở cấp module nên còn nguyên khi rời rồi vào lại /on-tap
 * bằng điều hướng mềm (tải lại trang thì mất, khi đó khôi phục theo snapshot trong IndexedDB).
 */
let chain: Promise<void> = Promise.resolve();
let doneSessionId: string | null = null;

/** Xếp một thao tác ghi/xóa vào chuỗi tuần tự; thao tác lỗi chỉ cảnh báo, không làm đứt chuỗi. */
export function queueSnapshotOp(op: () => Promise<unknown>): void {
  chain = chain.then(op).then(
    () => {},
    (e) => console.warn("review: không lưu được phiên", e),
  );
}

/** Chờ các thao tác đã xếp xong, tối đa `ms`. */
export async function waitSnapshotOps(ms = 3000): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([chain, new Promise<void>((r) => (timer = setTimeout(r, ms)))]);
  clearTimeout(timer);
}

/** Chỉ cần nhớ phiên xong gần nhất: snapshot của nó có thể chưa kịp xóa. */
export function markSessionDone(sessionId: string): void {
  doneSessionId = sessionId;
}

export function isSessionDone(sessionId: string): boolean {
  return sessionId === doneSessionId;
}
