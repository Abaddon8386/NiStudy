import { createClient } from "@/lib/supabase/client";
import type { SkillId } from "@/ui/skills";
import { readSkillDoneToday, type LocalSkill } from "./skill-day";

export interface TodayDone {
  skillDone: boolean;
  quizDone: boolean;
}

/** Loại bài (cột `reading_passages.kind`) mà kỹ năng gợi ý tính là xong; kỹ năng khác không có tín hiệu theo ngày. */
export function kindForSkill(skill: SkillId): "reading" | "listening" | null {
  if (skill === "doc") return "reading";
  if (skill === "nghe") return "listening";
  return null;
}

/**
 * Hàm thuần: từ dữ liệu thô tính "hôm nay đã làm".
 * - quiz: có lượt trắc nghiệm với study_date = hôm nay.
 * - kỹ năng đọc/nghe: có lượt làm hôm nay của bài đúng loại.
 * - ngữ pháp/nói/kaiwa: có dấu cục bộ hôm nay (`localSkills`, xem `skill-day.ts`).
 */
export function computeTodayDone(
  today: string,
  skill: SkillId,
  quizDates: readonly string[],
  attempts: readonly { passage_id: string; study_date: string }[],
  passages: readonly { id: string; kind: string }[],
  localSkills: ReadonlySet<LocalSkill> = new Set(),
): TodayDone {
  const kind = kindForSkill(skill);
  const ids = new Set(passages.filter((p) => p.kind === kind).map((p) => p.id));
  return {
    quizDone: quizDates.includes(today),
    skillDone:
      kind !== null
        ? attempts.some((a) => a.study_date === today && ids.has(a.passage_id))
        : localSkills.has(skill as LocalSkill),
  };
}

/** Tải tín hiệu từ Supabase (RLS chỉ trả hàng của chính người dùng). Lỗi: ném Error. */
export async function loadTodayDone(userId: string, today: string, skill: SkillId): Promise<TodayDone> {
  const db = createClient();
  const kind = kindForSkill(skill);
  const quizQ = db.from("quiz_attempts").select("study_date").eq("user_id", userId).eq("study_date", today).limit(1);
  const readQ = kind
    ? db.from("reading_attempts").select("passage_id,study_date").eq("user_id", userId).eq("study_date", today)
    : null;
  const [quiz, read] = await Promise.all([quizQ, readQ]);
  if (quiz.error) throw new Error(quiz.error.message);
  if (read?.error) throw new Error(read.error.message);
  const attempts = (read?.data ?? []) as { passage_id: string; study_date: string }[];
  let passages: { id: string; kind: string }[] = [];
  if (kind && attempts.length > 0) {
    const p = await db
      .from("reading_passages")
      .select("id,kind")
      .in("id", [...new Set(attempts.map((a) => a.passage_id))]);
    if (p.error) throw new Error(p.error.message);
    passages = (p.data ?? []) as { id: string; kind: string }[];
  }
  return computeTodayDone(
    today,
    skill,
    ((quiz.data ?? []) as { study_date: string }[]).map((r) => r.study_date),
    attempts,
    passages,
    readSkillDoneToday(userId, today),
  );
}
