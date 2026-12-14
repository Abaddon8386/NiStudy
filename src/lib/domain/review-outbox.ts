import type { ReviewPayload } from "./review";

/**
 * Hàng chờ gửi lượt ôn lên `submit_reviews`. Bản sao bền (IndexedDB) nằm sau interface `OutboxStore`
 * để sống sót qua tải lại trang và mất mạng lâu (FR-27); gửi lại cùng `review_id` an toàn nhờ máy chủ idempotent.
 */

/** Kho bền của hàng chờ. Mọi bản ghi gắn userId; `loadForUser` chỉ trả lượt của đúng người đó. */
export interface OutboxStore {
  persist(userId: string, p: ReviewPayload): Promise<void>;
  remove(reviewIds: string[]): Promise<void>;
  loadForUser(userId: string): Promise<ReviewPayload[]>;
}

interface Item {
  userId: string;
  p: ReviewPayload;
  /** Đã ghi vào kho (hoặc ghi lỗi): chỉ gửi sau khi bản bền đã có (FR-27). */
  persisted: Promise<void>;
  /** true khi đã có bản bền trong kho; false nếu chưa ghi xong, ghi lỗi hoặc không có kho. */
  durable: boolean;
}

export interface SubmitResult {
  review_id: string;
  status: string;
}

/** `submit` ném lỗi khi mạng/máy chủ lỗi; `permanent: true` nghĩa là lô bị từ chối vĩnh viễn (không thử lại). */
export class SubmitError extends Error {
  constructor(
    message: string,
    readonly permanent = false,
  ) {
    super(message);
    this.name = "SubmitError";
  }
}

export interface OutboxOptions {
  batchSize?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  now?: () => number;
  /** Hẹn gọi lại `fn` sau `ms` (mặc định setTimeout). */
  schedule?: (fn: () => void, ms: number) => void;
  onChange?: () => void;
  /** Id người dùng của phiên hiện tại (null: chưa đăng nhập). Chỉ lượt của người này được gửi. */
  /** string: biết; null: chắc chắn chưa đăng nhập; undefined: chưa rõ (lỗi tạm, ví dụ offline lúc token hết hạn): không bỏ, không gửi. */
  currentUser?: () => Promise<string | null | undefined>;
  warn?: (message: string, detail?: unknown) => void;
  store?: OutboxStore;
}

export class ReviewOutbox {
  private items: Item[] = [];
  private failures = 0;
  private rejected = 0;
  private retryAt = 0;
  private inflight: Promise<void> | null = null;
  private readonly store?: OutboxStore;
  private readonly batchSize: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly now: () => number;
  private readonly schedule: (fn: () => void, ms: number) => void;
  private readonly onChange: () => void;
  private readonly currentUser?: () => Promise<string | null | undefined>;
  /** Tăng mỗi lần clear(): lô đã cắt trước đó bị bỏ, không gửi. */
  private epoch = 0;
  private readonly warn: (message: string, detail?: unknown) => void;

  constructor(
    private readonly submit: (batch: ReviewPayload[]) => Promise<SubmitResult[]>,
    opts: OutboxOptions = {},
  ) {
    this.batchSize = opts.batchSize ?? 20;
    this.baseDelayMs = opts.baseDelayMs ?? 2000;
    this.maxDelayMs = opts.maxDelayMs ?? 30_000;
    this.now = opts.now ?? Date.now;
    this.schedule = opts.schedule ?? ((fn, ms) => void setTimeout(fn, ms));
    this.onChange = opts.onChange ?? (() => {});
    this.currentUser = opts.currentUser;
    this.warn = opts.warn ?? ((m, d) => console.warn(m, d));
    this.store = opts.store;
  }

  get size(): number {
    return this.items.length;
  }

  /** Số lượt chưa có bản bền (ghi IndexedDB lỗi, chưa xong hoặc không dùng được): mất nếu đóng tab. */
  get unpersistedCount(): number {
    return this.items.filter((i) => !i.durable).length;
  }

  /** Đang có lỗi gửi liên tiếp (mất mạng hoặc máy chủ không phản hồi): dùng cho dải báo trạng thái (FR-26). */
  get failing(): boolean {
    return this.failures > 0;
  }

  /** Số lượt máy chủ từ chối (không lưu được, bị bỏ) kể từ lần `dismissRejected()`: UI báo người dùng thay vì mất im lặng. */
  get rejectedCount(): number {
    return this.rejected;
  }

  dismissRejected(): void {
    if (this.rejected === 0) return;
    this.rejected = 0;
    this.onChange();
  }

  /**
   * Thêm một lượt, ghi vào kho bền trong nền rồi thử gửi (không chặn; bỏ qua nếu đang chờ backoff).
   * Promise trả về resolve khi bản bền đã ghi xong (không bao giờ reject: lỗi kho chỉ cảnh báo, lượt vẫn ở bộ nhớ).
   */
  enqueue(p: ReviewPayload, userId: string): Promise<void> {
    const store = this.store;
    const item: Item = { userId, p, persisted: Promise.resolve(), durable: false };
    if (store) {
      item.persisted = (async () => store.persist(userId, p))().then(
        () => {
          item.durable = true;
          this.onChange();
        },
        (e) => this.warn("outbox: không ghi được IndexedDB, giữ trong bộ nhớ", e),
      );
    }
    const persisted = item.persisted;
    this.items.push(item);
    this.onChange();
    void this.flush();
    return persisted;
  }

  /** Nạp lượt chưa gửi của `userId` từ kho bền (mở app, có mạng lại) rồi thử gửi. Trùng review_id thì bỏ qua. */
  async hydrate(userId: string, force = false): Promise<void> {
    if (!this.store) return;
    let stored: ReviewPayload[];
    try {
      stored = await this.store.loadForUser(userId);
    } catch (e) {
      this.warn("outbox: không đọc được IndexedDB", e);
      return;
    }
    const have = new Set(this.items.map((i) => i.p.review_id));
    const add: Item[] = stored
      .filter((p) => !have.has(p.review_id))
      .sort((a, b) => a.reviewed_at.localeCompare(b.reviewed_at))
      .map((p) => ({ userId, p, persisted: Promise.resolve(), durable: true }));
    if (add.length > 0) {
      this.items = [...add, ...this.items];
      this.onChange();
    }
    void this.flush(force);
  }

  /** Xóa sạch hàng chờ trong bộ nhớ (đăng xuất). Kho bền do `clearLocalData` xóa; hết phiên đăng nhập vẫn giữ lượt cho lần đăng nhập lại. */
  clear(): void {
    this.epoch++;
    this.items = [];
    this.failures = 0;
    this.rejected = 0;
    this.retryAt = 0;
    this.onChange();
  }

  /** Gửi lần lượt từng lô cho tới khi hết hoặc gặp lỗi. `force` bỏ qua thời gian chờ backoff. */
  flush(force = false): Promise<void> {
    if (this.inflight) return this.inflight;
    if (this.items.length === 0) return Promise.resolve();
    if (!force && this.now() < this.retryAt) return Promise.resolve();
    const run = this.run().finally(() => {
      this.inflight = null;
    });
    this.inflight = run;
    return run;
  }

  private fail(): void {
    this.failures++;
    const delay = Math.min(this.maxDelayMs, this.baseDelayMs * 2 ** (this.failures - 1));
    this.retryAt = this.now() + delay;
    this.schedule(() => void this.flush(), delay);
    this.onChange();
  }

  /**
   * Người dùng hiện tại; `currentUser` ném lỗi (ví dụ khóa Auth hết giờ khi hai tab cùng làm mới token) thì coi
   * như chưa rõ (undefined): vòng gửi gọi fail() và đặt lịch thử lại, lượt không kẹt (CODE-08).
   */
  private async userNow(): Promise<string | null | undefined> {
    try {
      return await this.currentUser!();
    } catch (e) {
      this.warn("outbox: không đọc được người dùng hiện tại", e);
      return undefined;
    }
  }

  /** Bỏ khỏi bộ nhớ lượt không thuộc người dùng hiện tại (bản bền của họ giữ nguyên). false: chưa rõ người dùng. */
  private async dropForeign(): Promise<boolean> {
    if (!this.currentUser) return true;
    const uid = await this.userNow();
    if (uid === undefined) return false;
    const foreign = this.items.filter((i) => i.userId !== uid);
    if (foreign.length > 0) {
      // Lượt của người dùng khác (hoặc chưa đăng nhập) không bao giờ được gửi.
      this.warn(`submit_reviews: bỏ ${foreign.length} lượt của người dùng khác`);
      this.items = this.items.filter((i) => i.userId === uid);
      this.onChange();
    }
    return true;
  }

  /**
   * Gửi một lô; nếu máy chủ từ chối vĩnh viễn thì chia đôi và gửi lại (đệ quy tới 1 lượt) để chỉ lượt hỏng bị bỏ.
   * Lượt hỏng trả về trạng thái "rejected" (vòng gửi đếm và xóa như lượt bị từ chối). Lỗi tạm hoặc `clear()`
   * giữa chừng thì dừng và trả phần đã xong (có thể rỗng); lỗi tạm được thử lại ở vòng sau.
   * `failed: true` khi dừng vì lỗi tạm.
   */
  private async submitIsolating(
    batch: ReviewPayload[],
    epoch: number,
  ): Promise<{ results: SubmitResult[]; failed: boolean }> {
    try {
      return { results: await this.submit(batch), failed: false };
    } catch (e) {
      if (this.epoch !== epoch) return { results: [], failed: false };
      if (!(e instanceof SubmitError && e.permanent)) return { results: [], failed: true };
      if (batch.length === 1) {
        this.warn("submit_reviews: lượt bị từ chối, bỏ", e.message);
        return { results: [{ review_id: batch[0].review_id, status: "rejected" }], failed: false };
      }
      const mid = Math.ceil(batch.length / 2);
      const first = await this.submitIsolating(batch.slice(0, mid), epoch);
      if (first.failed || this.epoch !== epoch) return first;
      const second = await this.submitIsolating(batch.slice(mid), epoch);
      return { results: [...first.results, ...second.results], failed: second.failed };
    }
  }

  private async run(): Promise<void> {
    while (true) {
      // Kiểm lại trước MỖI lô: lượt của người khác có thể được thêm hoặc phiên đổi khi lô trước đang gửi.
      // Sau mỗi await nếu `clear()` đã chạy (epoch đổi) thì bỏ vòng này, không gọi fail() làm kẹt `failing`.
      const epoch = this.epoch;
      const known = await this.dropForeign();
      if (this.epoch !== epoch) continue;
      if (!known) return this.fail();
      if (this.items.length === 0) return;
      const batchItems = this.items.slice(0, this.batchSize);
      const batch = batchItems.map((i) => i.p);
      await Promise.all(batchItems.map((i) => i.persisted));
      // Trong lúc chờ ghi bền phiên có thể đổi hoặc hàng chờ bị xóa: kiểm lại ngay trước khi gửi.
      if (this.epoch !== epoch) continue;
      if (this.currentUser) {
        const uid = await this.userNow();
        if (this.epoch !== epoch) continue;
        if (uid === undefined) return this.fail();
        if (batchItems.some((i) => i.userId !== uid)) continue;
      }
      const { results, failed } = await this.submitIsolating(batch, epoch);
      if (this.epoch !== epoch) {
        // Đã đăng xuất/đổi người giữa chừng: không đụng trạng thái lỗi; lượt máy chủ đã nhận thì xóa khỏi kho bền.
        const accepted = results.filter((r) => r.status === "accepted" || r.status === "duplicate" || r.status === "rejected").map((r) => r.review_id);
        this.removeFromStore(accepted);
        continue;
      }
      if (results.length === 0 && failed) return this.fail();
      const hadFailures = this.failures > 0;
      this.failures = 0;
      this.retryAt = 0;
      if (hadFailures) this.onChange();
      const done: string[] = [];
      for (const r of results) {
        if (r.status === "rejected") {
          this.warn("submit_reviews: lượt bị từ chối", r.review_id);
          this.rejected++;
        }
        if (r.status === "accepted" || r.status === "duplicate" || r.status === "rejected") done.push(r.review_id);
      }
      // Lượt không có trong kết quả (máy chủ bỏ sót) giữ lại; không có tiến triển thì dừng, tránh vòng lặp vô hạn.
      const before = this.items.length;
      this.drop(done);
      if (this.items.length === before || failed) {
        this.fail();
        return;
      }
    }
  }

  private removeFromStore(ids: string[]): void {
    const store = this.store;
    if (store && ids.length > 0) {
      void (async () => store.remove(ids))().catch((e) => this.warn("outbox: không xóa được khỏi IndexedDB", e));
    }
  }

  private drop(ids: string[]): void {
    const set = new Set(ids);
    this.items = this.items.filter((i) => !set.has(i.p.review_id));
    this.onChange();
    this.removeFromStore(ids);
  }
}

/**
 * Trước khi tải hàng đợi hôm nay: nếu còn lượt chưa gửi và đang online thì chờ gửi xong, tối đa `maxMs`,
 * để thẻ vừa ôn không hiện lại như đến hạn. Offline hoặc hàng chờ rỗng thì không chờ gì.
 * Hết hạn chờ thì cứ tiếp tục (lượt vẫn ở hàng chờ, gửi sau).
 */
export async function settleOutbox(
  outbox: { size: number; flush(force?: boolean): Promise<void> },
  online: boolean,
  maxMs = 3000,
): Promise<void> {
  if (!online || outbox.size === 0) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      outbox.flush(true).catch(() => {}),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, maxMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
