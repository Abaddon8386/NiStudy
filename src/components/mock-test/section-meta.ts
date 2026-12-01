import type { SectionId } from "@/lib/mock-test";
import { skillById, type Skill, type SkillId } from "@/ui/skills";

/** Mỗi phần thi mượn nhận diện (chữ Nhật, màu) và trang học của một kỹ năng sẵn có. */
const SECTION_SKILL: Record<SectionId, SkillId> = {
  vocab: "on-tap",
  grammar: "ngu-phap",
  reading: "doc",
  listening: "nghe",
};

export const sectionSkill = (id: SectionId): Skill => skillById(SECTION_SKILL[id]);

/** Trang học để ôn thêm khi phần này yếu. */
export const SECTION_STUDY: Record<SectionId, { href: string; label: string }> = {
  vocab: { href: "/on-tap", label: "Ôn thẻ từ vựng" },
  grammar: { href: "/ngu-phap", label: "Học ngữ pháp" },
  reading: { href: "/doc", label: "Luyện đọc" },
  listening: { href: "/nghe", label: "Luyện nghe" },
};

/** Tên ngắn trên thanh các phần. */
export const SECTION_SHORT: Record<SectionId, string> = {
  vocab: "Từ vựng",
  grammar: "Ngữ pháp",
  reading: "Đọc",
  listening: "Nghe",
};
