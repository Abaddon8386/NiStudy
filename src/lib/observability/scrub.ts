/**
 * Làm sạch dữ liệu trước khi gửi báo lỗi (Sentry). Hàm thuần, không phụ thuộc SDK:
 * kiểu cấu trúc tối thiểu để dùng cho cả `beforeSend` lẫn `beforeBreadcrumb`.
 * Nguyên tắc: bỏ query/hash khỏi URL, bỏ cookie/header/body/user, bỏ breadcrumb console và ui,
 * thay chuỗi giống email bằng `[email]`.
 */

const EMAIL_RE = /[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;

/** Thay chuỗi dạng email bằng `[email]`. */
export function scrubEmails(text: string): string {
  return text.replace(EMAIL_RE, "[email]");
}

/** Bỏ query string và hash; giữ nguyên dạng tuyệt đối/tương đối của đầu vào. */
export function stripUrl(url: string): string {
  const cut = url.search(/[?#]/);
  return cut === -1 ? url : url.slice(0, cut);
}

/** Chuỗi có thể là URL (kể cả "/path?x=1"): bỏ query/hash rồi bỏ email. */
function cleanUrl<T>(value: T): T {
  return (typeof value === "string" ? scrubEmails(stripUrl(value)) : value) as T;
}

export type ScrubBreadcrumb = {
  type?: string;
  category?: string;
  message?: string;
  data?: Record<string, unknown>;
};

/** Breadcrumb console/ui có thể chứa nội dung người dùng gõ hoặc nhãn nút: bỏ hẳn. */
export function isDroppedBreadcrumb(b: ScrubBreadcrumb): boolean {
  const c = b.category ?? "";
  return c === "console" || c === "ui" || c.startsWith("ui.");
}

const URL_DATA_KEYS = ["url", "from", "to"] as const;

/** Dùng cho `beforeBreadcrumb`: trả `null` để bỏ, hoặc bản đã làm sạch. */
export function scrubBreadcrumb<T extends ScrubBreadcrumb>(breadcrumb: T): T | null {
  if (isDroppedBreadcrumb(breadcrumb)) return null;
  const out: T = { ...breadcrumb };
  if (typeof out.message === "string") out.message = scrubEmails(out.message);
  if (out.data && typeof out.data === "object") {
    const data: Record<string, unknown> = { ...out.data };
    for (const key of URL_DATA_KEYS) if (key in data) data[key] = cleanUrl(data[key]);
    // Thân yêu cầu/phản hồi nếu có thì không gửi.
    delete data.request_body;
    delete data.response_body;
    delete data.body;
    out.data = data;
  }
  return out;
}

export type ScrubEvent = {
  message?: string;
  transaction?: string;
  user?: unknown;
  logentry?: { message?: string };
  request?: {
    url?: string;
    query_string?: unknown;
    cookies?: unknown;
    headers?: unknown;
    data?: unknown;
    };
  exception?: { values?: Array<{ value?: string }> };
  breadcrumbs?: ScrubBreadcrumb[];
  contexts?: Record<string, unknown>;
  extra?: Record<string, unknown>;
  tags?: Record<string, unknown>;
};

const URL_LIKE_KEY = /url|path/i;

/** Dùng cho `beforeSend`/`beforeSendTransaction`: trả bản đã làm sạch (không sửa đối tượng gốc). */
export function scrubEvent<T extends ScrubEvent>(event: T): T {
  const out: T = { ...event };

  delete out.user;
  if (typeof out.message === "string") out.message = scrubEmails(out.message);
  if (typeof out.transaction === "string") out.transaction = cleanUrl(out.transaction);

  if (out.logentry) {
    out.logentry = { ...out.logentry };
    if (typeof out.logentry.message === "string") out.logentry.message = scrubEmails(out.logentry.message);
  }

  if (out.request) {
    const req = { ...out.request };
    if (typeof req.url === "string") req.url = cleanUrl(req.url);
    delete req.query_string;
    delete req.cookies;
    delete req.headers;
    delete req.data;
    out.request = req;
  }

  // onRequestError đặt contexts.nextjs.request_path = đường dẫn kèm query: bỏ query/hash mọi khóa dạng url/path.
  if (out.contexts && typeof out.contexts === "object") {
    const contexts: Record<string, unknown> = {};
    for (const [name, ctx] of Object.entries(out.contexts)) {
      if (ctx && typeof ctx === "object" && !Array.isArray(ctx)) {
        const copy: Record<string, unknown> = { ...(ctx as Record<string, unknown>) };
        for (const key of Object.keys(copy)) if (URL_LIKE_KEY.test(key)) copy[key] = cleanUrl(copy[key]);
        contexts[name] = copy;
      } else contexts[name] = ctx;
    }
    out.contexts = contexts;
  }

  // extra/tags: chuỗi bỏ email; khóa dạng url/path còn bỏ query/hash.
  for (const bag of ["extra", "tags"] as const) {
    const src = out[bag];
    if (src && typeof src === "object" && !Array.isArray(src)) {
      const copy: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(src)) {
        copy[key] =
          typeof value !== "string" ? value : URL_LIKE_KEY.test(key) ? cleanUrl(value) : scrubEmails(value);
      }
      out[bag] = copy as T[typeof bag];
    }
  }

  if (out.exception?.values) {
    out.exception = {
      ...out.exception,
      values: out.exception.values.map((v) => (typeof v.value === "string" ? { ...v, value: scrubEmails(v.value) } : v)),
    };
  }

  if (Array.isArray(out.breadcrumbs)) {
    out.breadcrumbs = out.breadcrumbs.map((b) => scrubBreadcrumb(b)).filter((b): b is ScrubBreadcrumb => b !== null);
  }

  return out;
}
