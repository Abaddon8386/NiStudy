import path from "node:path";
import { NextResponse } from "next/server";
import { checkRequestHeaders, DELETE_STATUS } from "@/lib/account/validate";
import {
  countItems,
  formatDateVi,
  KINDS,
  listItems,
  ReviewError,
  updateItem,
  type ReviewKind,
  type ReviewPatch,
} from "../../../../../scripts/data/lib/review.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const STATUS = { "bad-input": 400, "not-found": 404, conflict: 409 } as const;
const PATCH_KEYS = ["trang_thai", "meaning_vi", "han_viet_main", "ghi_chu"] as const;

/** Trang duyệt nội dung: chỉ chạy với `next dev`; production trả 404. Ghi thẳng vào data/vi. */
function root() {
  return path.join(/* turbopackIgnore: true */ process.cwd(), "data", "vi");
}

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: NO_STORE });
}

const isKind = (v: unknown): v is ReviewKind => typeof v === "string" && (KINDS as readonly string[]).includes(v);

export async function GET(request: Request) {
  if (process.env.NODE_ENV !== "development") return new NextResponse(null, { status: 404 });
  const loai = new URL(request.url).searchParams.get("loai");
  try {
    if (loai === null) return NextResponse.json({ counts: countItems(root()) }, { headers: NO_STORE });
    if (!isKind(loai)) return fail("Loại nội dung không hợp lệ.", 400);
    return NextResponse.json({ items: listItems(root(), loai) }, { headers: NO_STORE });
  } catch (e) {
    if (e instanceof ReviewError) return fail(e.message, STATUS[e.code]);
    return fail("Không đọc được dữ liệu.", 500);
  }
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") return new NextResponse(null, { status: 404 });

  const headerErr = checkRequestHeaders(request.url, request.headers.get("origin"), request.headers.get("content-type"));
  if (headerErr) return fail(headerErr, DELETE_STATUS[headerErr]);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail("Nội dung gửi lên không phải JSON.", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return fail("Nội dung gửi lên không hợp lệ.", 400);
  const b = body as Record<string, unknown>;
  if (!isKind(b.loai)) return fail("Loại nội dung không hợp lệ.", 400);
  if (typeof b.id !== "string" || b.id === "" || b.id.length > 200) return fail("id không hợp lệ.", 400);

  const patch: ReviewPatch = {};
  for (const k of PATCH_KEYS) {
    const v = b[k];
    if (v === undefined) continue;
    if (typeof v !== "string" || v.length > 1000) return fail(`Trường ${k} không hợp lệ.`, 400);
    patch[k] = v;
  }

  try {
    const item = updateItem(root(), b.loai, b.id, patch, formatDateVi());
    return NextResponse.json({ item }, { headers: NO_STORE });
  } catch (e) {
    if (e instanceof ReviewError) return fail(e.message, STATUS[e.code]);
    return fail("Không ghi được dữ liệu.", 500);
  }
}
