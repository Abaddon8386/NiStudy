import { studyDate } from "@/lib/domain/study-day";
import { deviceTimeZone } from "./api";
import { markSkillDone, type LocalSkill } from "./skill-day";

/** Ghi dấu cho ngày học hiện tại (cùng cách tính với trang chính). Không có userId thì không làm gì. */
export function markSkillDoneNow(userId: string | null | undefined, skill: LocalSkill): void {
  if (!userId) return;
  markSkillDone(userId, skill, studyDate(new Date(), deviceTimeZone()));
}
