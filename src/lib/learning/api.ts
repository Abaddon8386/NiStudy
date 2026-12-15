import { createClient } from "@/lib/supabase/client";
import { dayEnd, studyDate } from "@/lib/domain/study-day";
import { buildSession, type SessionCard, type TodayQueue } from "@/lib/domain/queue";
import { SubmitError, type SubmitResult } from "@/lib/domain/review-outbox";
import type { ReviewPayload } from "@/lib/domain/review";
import { fetchProfile, type Level } from "@/lib/profile/settings";

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * `level`: cấp hồ sơ. `levelExhausted`: không còn thẻ mới nào của cấp (kana nếu chưa biết kana, kanji, từ, ngữ pháp);
 * `new_candidates` rỗng nghĩa là hết thẻ chưa học, khác với hết hạn mức hôm nay (FR-06).
 */
export type LoadResult =
  | { ok: true; cards: SessionCard[]; level: Level; levelExhausted: boolean }
  | { ok: false; error: string };

/** Tải hàng đợi hôm nay (RPC get_today_queue) và dựng danh sách thẻ của phiên (FR-13, FR-16). */
export async function loadTodaySession(now: Date = new Date()): Promise<LoadResult> {
  try {
    const tz = deviceTimeZone();
    // Hồ sơ và hàng đợi độc lập (RPC tự đọc profiles phía máy chủ, không phụ thuộc fetchProfile của client): gửi song song để bỏ một lượt chờ nối tiếp.
    const [profile, { data, error }] = await Promise.all([
      fetchProfile(),
      createClient().rpc("get_today_queue", {
        p_study_date: studyDate(now, tz),
        p_day_end: dayEnd(now, tz).toISOString(),
      }),
    ]);
    if (!profile.ok) return { ok: false, error: profile.error };
    if (error) return { ok: false, error: error.message };
    const q = data as TodayQueue | null;
    if (!q || !Array.isArray(q.due) || !Array.isArray(q.new_candidates)) {
      return { ok: false, error: "bad-queue" };
    }
    const p = profile.data.profile;
    return {
      ok: true,
      cards: buildSession({
        due: q.due,
        newCandidates: q.new_candidates,
        newDoneToday: q.new_done_today ?? 0,
        newPerDay: p.newPerDay,
        knowsKana: p.knowsKana,
      }),
      level: p.level,
      levelExhausted: q.new_candidates.length === 0,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "network" };
  }
}

/** Gửi một lô lượt ôn. Lỗi dữ liệu (mã 22xxx) là vĩnh viễn; còn lại (mạng, phiên hết hạn) thử lại được. */
export async function submitReviews(batch: ReviewPayload[]): Promise<SubmitResult[]> {
  // Quá 10 giây không phản hồi coi là mất mạng (FR-26): hủy, hàng chờ thử lại sau.
  const { data, error } = await createClient()
    .rpc("submit_reviews", { p_reviews: batch })
    .abortSignal(AbortSignal.timeout(10_000));
  if (error) throw new SubmitError(error.message, /^22/.test(error.code ?? ""));
  return (data ?? []) as SubmitResult[];
}
