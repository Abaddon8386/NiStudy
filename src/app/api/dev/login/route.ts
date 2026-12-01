import { NextResponse } from "next/server";
import { checkRequestHeaders, DELETE_STATUS } from "@/lib/account/validate";
import { devLoginEnabled } from "@/lib/auth/dev-login";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/** Đăng nhập nhanh bằng tài khoản thử trong .env.local. Chỉ chạy với `next dev`; production trả 404. */
export async function POST(request: Request) {
  if (!devLoginEnabled()) return new NextResponse(null, { status: 404 });

  const headerErr = checkRequestHeaders(
    request.url,
    request.headers.get("origin"),
    request.headers.get("content-type"),
  );
  if (headerErr) return NextResponse.json({ error: headerErr }, { status: DELETE_STATUS[headerErr], headers: NO_STORE });

  const email = process.env.DEV_LOGIN_EMAIL;
  const password = process.env.DEV_LOGIN_PASSWORD;
  if (!email || !password) {
    return NextResponse.json({ error: "chua-cau-hinh" }, { status: 503, headers: NO_STORE });
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return NextResponse.json({ error: "dang-nhap-loi" }, { status: 401, headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "dang-nhap-loi" }, { status: 401, headers: NO_STORE });
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
