/** Ghi âm một đoạn bằng MediaRecorder; chỉ xin micro khi gọi `startRecording` (ADR-0008). Không React, không lưu trữ. */

/** Thời lượng tối đa mỗi bản (đặc tả G mục 3). */
export const MAX_RECORD_MS = 20_000;

export interface Clip {
  blob: Blob;
  mimeType: string;
  durationMs: number;
  /** true: tự dừng vì chạm giới hạn thời lượng. */
  auto: boolean;
}

export type RecordErrorKind = "unsupported" | "denied" | "no-device" | "empty" | "failed";

export class RecordError extends Error {
  readonly kind: RecordErrorKind;
  constructor(kind: RecordErrorKind, message?: string) {
    super(message ?? kind);
    this.name = "RecordError";
    this.kind = kind;
  }
}

export function canRecord(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    typeof MediaRecorder !== "undefined"
  );
}

const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/mp4"] as const;

/** Định dạng đầu tiên trình duyệt hỗ trợ; không có thì để trình duyệt tự chọn (undefined). */
export function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return undefined;
  return MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m));
}

/** Thông báo tiếng Việt cho từng loại lỗi (dùng chung /noi và /kaiwa). */
export function recordErrorMessage(kind: RecordErrorKind): string {
  switch (kind) {
    case "unsupported":
      return "Trình duyệt này chưa hỗ trợ ghi âm. Bạn vẫn nghe mẫu và luyện bình thường.";
    case "denied":
      return "Chưa có quyền dùng micro. Hãy cho phép micro cho trang này trong trình duyệt rồi thử lại. Bạn vẫn nghe mẫu được.";
    case "no-device":
      return "Không tìm thấy micro trên thiết bị. Bạn vẫn nghe mẫu được.";
    case "empty":
      return "Bản ghi trống. Hãy nói lâu hơn một chút rồi bấm Dừng.";
    default:
      return "Chưa ghi âm được. Hãy thử lại.";
  }
}

export interface ActiveRecording {
  /** Dừng và lấy bản ghi (gọi nhiều lần vẫn trả cùng kết quả). */
  stop(): Promise<Clip>;
  /** Bỏ bản ghi, nhả micro. */
  cancel(): void;
  /** Hoàn tất khi dừng (kể cả tự dừng). Lỗi: từ chối với RecordError. */
  done: Promise<Clip>;
}

function classify(e: unknown): RecordError {
  const name = (e as { name?: string } | null)?.name;
  if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") return new RecordError("denied");
  if (name === "NotFoundError" || name === "OverconstrainedError" || name === "DevicesNotFoundError") return new RecordError("no-device");
  return new RecordError("failed");
}

/** Xin micro và bắt đầu ghi. Từ chối với RecordError nếu không hỗ trợ/bị từ chối/lỗi. */
export async function startRecording(maxMs: number = MAX_RECORD_MS): Promise<ActiveRecording> {
  if (!canRecord()) throw new RecordError("unsupported");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    throw classify(e);
  }
  const stopTracks = () => stream.getTracks().forEach((t) => t.stop());

  let mr: MediaRecorder;
  const mime = pickMimeType();
  try {
    mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
  } catch {
    stopTracks();
    throw new RecordError("failed");
  }

  const chunks: Blob[] = [];
  const startedAt = Date.now();
  let auto = false;
  let cancelled = false;

  const done = new Promise<Clip>((resolve, reject) => {
    mr.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    mr.onerror = () => {
      clearTimeout(timer);
      stopTracks();
      reject(new RecordError("failed"));
    };
    mr.onstop = () => {
      clearTimeout(timer);
      stopTracks();
      if (cancelled) return reject(new RecordError("failed", "cancelled"));
      const type = mr.mimeType || mime || "audio/webm";
      const blob = new Blob(chunks, { type });
      if (blob.size === 0) return reject(new RecordError("empty"));
      resolve({ blob, mimeType: type, durationMs: Math.min(Date.now() - startedAt, maxMs), auto });
    };
  });
  // Không để lỗi "bỏ bản ghi" thành unhandled rejection khi không ai chờ.
  done.catch(() => {});

  const halt = () => {
    if (mr.state !== "inactive") mr.stop();
  };
  try {
    mr.start();
  } catch {
    stopTracks();
    throw new RecordError("failed");
  }
  const timer = setTimeout(() => {
    auto = true;
    halt();
  }, maxMs);

  return {
    done,
    stop() {
      halt();
      return done;
    },
    cancel() {
      cancelled = true;
      clearTimeout(timer);
      if (mr.state !== "inactive") mr.stop();
      else stopTracks();
    },
  };
}
