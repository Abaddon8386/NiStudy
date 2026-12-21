/** Kỹ năng không có dữ liệu theo ngày trên máy chủ nên đánh dấu cục bộ: ngữ pháp, nói, kaiwa. */
export type LocalSkill = "ngu-phap" | "noi" | "kaiwa";

export const SKILL_DAY_PREFIX = "nihongo:skill-day:";
const SKILLS: readonly LocalSkill[] = ["ngu-phap", "noi", "kaiwa"];

export const skillDayKey = (userId: string) => `${SKILL_DAY_PREFIX}${userId}`;

function read(userId: string): { date: string; skills: LocalSkill[] } | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(skillDayKey(userId)) ?? "null");
    if (!v || typeof v !== "object") return null;
    const { date, skills } = v as { date?: unknown; skills?: unknown };
    if (typeof date !== "string" || !Array.isArray(skills)) return null;
    return { date, skills: skills.filter((s): s is LocalSkill => SKILLS.includes(s as LocalSkill)) };
  } catch {
    return null;
  }
}

/** Ghi dấu "hôm nay đã luyện kỹ năng này". Ngày khác thì thay mới; không trùng. */
export function markSkillDone(userId: string, skill: LocalSkill, today: string): void {
  try {
    const cur = read(userId);
    const skills = cur && cur.date === today ? cur.skills : [];
    if (!skills.includes(skill)) skills.push(skill);
    localStorage.setItem(skillDayKey(userId), JSON.stringify({ date: today, skills }));
  } catch {
    /* không ghi được: bỏ qua */
  }
}

/** Các kỹ năng đã luyện trong ngày `today`; sai dạng hoặc khác ngày thì rỗng. */
export function readSkillDoneToday(userId: string, today: string): Set<LocalSkill> {
  const cur = read(userId);
  return new Set(cur && cur.date === today ? cur.skills : []);
}
