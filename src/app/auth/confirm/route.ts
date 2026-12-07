import { NextResponse, type NextRequest } from "next/server";
import { confirmPageUrl, isSameOrigin, planConfirm, planConfirmForm } from "@/lib/auth/confirm";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  // Liên kết email (token_hash): KHÔNG verify ở GET, vì trình quét link có thể mở trước và tiêu token dùng một lần.
  const page = confirmPageUrl(request.nextUrl.searchParams);
  if (page) return NextResponse.redirect(new URL(page, request.url), 303);

  const plan = planConfirm(request.nextUrl.searchParams);

  if (plan.kind !== "fail") {
    try {
      const supabase = await createClient();
      const { error } =
        plan.kind === "verify_otp"
          ? await supabase.auth.verifyOtp({ type: plan.type, token_hash: plan.tokenHash })
          : await supabase.auth.exchangeCodeForSession(plan.code);
      if (!error) return NextResponse.redirect(new URL(plan.target, request.url));
      // Chỉ ghi mã lỗi để chẩn đoán; không ghi code, token_hash hay cookie.
      console.warn("[auth/confirm] xác minh thất bại", {
        flow: plan.kind,
        code: error.code,
        name: error.name,
        status: error.status,
      });
    } catch (e) {
      console.warn("[auth/confirm] ngoại lệ khi xác minh", { flow: plan.kind, name: e instanceof Error ? e.name : "unknown" });
    }
  }
  return NextResponse.redirect(new URL(plan.onFail, request.url));
}

/** Nút trên trang trung gian `/xac-nhan-email`: chỉ lúc này mới tiêu token. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.url, request.headers.get("origin"))) {
    return new NextResponse(null, { status: 403 });
  }
  let plan: ReturnType<typeof planConfirmForm> = null;
  try {
    plan = planConfirmForm(await request.formData());
  } catch {
    // body không phải form: coi như thiếu tham số
  }
  if (!plan) return NextResponse.redirect(new URL(planConfirm(new URLSearchParams()).onFail, request.url), 303);

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type: plan.type, token_hash: plan.tokenHash });
    if (!error) return NextResponse.redirect(new URL(plan.target, request.url), 303);
    console.warn("[auth/confirm] xác minh thất bại", { flow: "verify_otp", code: error.code, name: error.name, status: error.status });
  } catch (e) {
    console.warn("[auth/confirm] ngoại lệ khi xác minh", { flow: "verify_otp", name: e instanceof Error ? e.name : "unknown" });
  }
  return NextResponse.redirect(new URL(plan.onFail, request.url), 303);
}
