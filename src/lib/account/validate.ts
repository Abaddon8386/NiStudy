/** Hàm thuần kiểm yêu cầu xóa tài khoản (FR-05, ADR-0006). Không phụ thuộc Next/Supabase. */

export type DeleteErrorCode =
  | "origin"
  | "content-type"
  | "body"
  | "chua-dang-nhap"
  | "sai-mat-khau"
  | "sai-xac-nhan"
  | "can-dang-nhap-lai"
  | "qua-nhanh"
  | "khong-xoa-duoc";

export const DELETE_STATUS: Record<DeleteErrorCode, number> = {
  origin: 403,
  "content-type": 415,
  body: 400,
  "chua-dang-nhap": 401,
  "sai-mat-khau": 403,
  "sai-xac-nhan": 400,
  "can-dang-nhap-lai": 401,
  "qua-nhanh": 429,
  "khong-xoa-duoc": 500,
};

/** Chỉ nhận cùng origin: header Origin phải có và trùng origin của request; Content-Type phải là JSON. */
export function checkRequestHeaders(
  requestUrl: string,
  origin: string | null,
  contentType: string | null,
): DeleteErrorCode | null {
  let own: string;
  try {
    own = new URL(requestUrl).origin;
  } catch {
    return "origin";
  }
  if (!origin || origin !== own) return "origin";
  const mime = (contentType ?? "").split(";")[0].trim().toLowerCase();
  if (mime !== "application/json") return "content-type";
  return null;
}

/** Tài khoản chỉ đăng nhập bằng OAuth phải vừa đăng nhập trong khoảng này mới được xóa. */
export const REAUTH_WINDOW_MS = 10 * 60 * 1000;

/** Chữ người dùng gõ để xác nhận xóa (tài khoản không có mật khẩu); chấp nhận cả bản không dấu. */
export const DELETE_CONFIRM_WORD = "XÓA";

export function isDeleteConfirmText(text: unknown): boolean {
  if (typeof text !== "string") return false;
  const t = text.normalize("NFC").trim();
  return t === "XÓA" || t === "XOA";
}

/** `last_sign_in_at` cách `now` không quá REAUTH_WINDOW_MS. Thiếu hoặc không đọc được ngày -> false. */
export function isRecentSignIn(lastSignInAt: string | null | undefined, now: number, windowMs = REAUTH_WINDOW_MS): boolean {
  if (!lastSignInAt) return false;
  const t = Date.parse(lastSignInAt);
  if (Number.isNaN(t)) return false;
  return now - t <= windowMs;
}

interface IdentityLike {
  provider?: string;
}
export interface DeletableUser {
  email?: string | null;
  identities?: IdentityLike[] | null;
  last_sign_in_at?: string | null;
}

/** Có danh tính email (mật khẩu) không. Dùng cho cả máy chủ (quyết định) lẫn client (chỉ hiển thị). */
export function userHasPassword(user: Pick<DeletableUser, "identities">): boolean {
  // Đóng an toàn: thiếu/rỗng identities (bất thường) thì coi như có mật khẩu, không cho xóa chỉ bằng "XÓA".
  if (!user.identities || user.identities.length === 0) return true;
  return user.identities.some((i) => i.provider === "email");
}

export interface DeleteBody {
  password?: string;
  confirm?: string;
}

/** Body phải là { password?: string (1..200), confirm?: string (1..20) }, có ít nhất một trường. */
export function parseDeleteBody(body: unknown): DeleteBody | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const { password, confirm } = body as Record<string, unknown>;
  const out: DeleteBody = {};
  if (password !== undefined) {
    if (typeof password !== "string" || password.length < 1 || password.length > 200) return null;
    out.password = password;
  }
  if (confirm !== undefined) {
    if (typeof confirm !== "string" || confirm.length < 1 || confirm.length > 20) return null;
    out.confirm = confirm;
  }
  if (out.password === undefined && out.confirm === undefined) return null;
  return out;
}

export type DeleteDecision =
  | { ok: true; method: "password"; email: string; password: string }
  | { ok: true; method: "confirm" }
  | { ok: false; error: DeleteErrorCode };

/**
 * Máy chủ quyết định cách xác nhận (không tin client): có danh tính email -> bắt buộc mật khẩu (bỏ qua `confirm`);
 * chỉ OAuth -> bắt buộc gõ XÓA và vừa đăng nhập trong REAUTH_WINDOW_MS.
 */
export function decideDeletion(user: DeletableUser, body: DeleteBody, now: number): DeleteDecision {
  if (userHasPassword(user)) {
    if (body.password === undefined) return { ok: false, error: "body" };
    if (!user.email) return { ok: false, error: "chua-dang-nhap" };
    return { ok: true, method: "password", email: user.email, password: body.password };
  }
  if (!isDeleteConfirmText(body.confirm)) return { ok: false, error: "sai-xac-nhan" };
  if (!isRecentSignIn(user.last_sign_in_at, now)) return { ok: false, error: "can-dang-nhap-lai" };
  return { ok: true, method: "confirm" };
}

/** Lỗi từ signInWithPassword: giới hạn tần suất -> qua-nhanh, còn lại -> sai-mat-khau. */
export function classifyVerifyError(err: { status?: number; code?: string } | null | undefined): DeleteErrorCode {
  if (err && (err.status === 429 || err.code === "over_request_rate_limit")) return "qua-nhanh";
  return "sai-mat-khau";
}

/** Câu tiếng Việt cho từng mã lỗi trả về từ API (client). */
export function deleteErrorMessage(code: string | undefined): string {
  if (code === "sai-mat-khau") return "Mật khẩu không đúng.";
  if (code === "sai-xac-nhan") return "Hãy gõ XÓA để xác nhận.";
  if (code === "can-dang-nhap-lai") return "Để an toàn, hãy đăng nhập lại bằng Google rồi xóa trong vòng 10 phút.";
  if (code === "qua-nhanh") return "Bạn thao tác quá nhanh. Hãy thử lại sau ít phút.";
  return "Chưa xóa được tài khoản. Dữ liệu của bạn vẫn còn nguyên. Hãy thử lại.";
}
