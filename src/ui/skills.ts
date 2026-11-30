// Nhận diện kỹ năng dùng chung: mỗi kỹ năng một chữ Nhật lớn và một khối màu (chỉ token có sẵn).
// Dùng cho thanh điều hướng, trang chính, trang /hoc, danh sách bài và đầu trang chi tiết.

export type SkillId = "on-tap" | "kana" | "ngu-phap" | "doc" | "nghe" | "noi" | "kaiwa" | "trac-nghiem";

export type SkillTone = "teal" | "ink" | "seal" | "marker";

export interface Skill {
  id: SkillId;
  href: string;
  label: string; // tên ngắn trên điều hướng
  glyph: string; // chữ Nhật đại diện, hiển thị lớn, aria-hidden
  tone: SkillTone; // nền khối màu; chữ trên nền: teal/ink/seal → paper, marker → ink
  tagline: string; // ≤ 6 chữ, không thuật ngữ
}

export const SKILLS: readonly Skill[] = [
  { id: "on-tap", href: "/on-tap", label: "Ôn tập", glyph: "今", tone: "teal", tagline: "Thẻ cần ôn hôm nay" },
  { id: "ngu-phap", href: "/ngu-phap", label: "Ngữ pháp", glyph: "文", tone: "teal", tagline: "Ghép câu cho đúng" },
  { id: "doc", href: "/doc", label: "Đọc", glyph: "読", tone: "ink", tagline: "Đọc đoạn văn ngắn" },
  { id: "nghe", href: "/nghe", label: "Nghe", glyph: "聞", tone: "seal", tagline: "Nghe hội thoại" },
  { id: "noi", href: "/noi", label: "Nói", glyph: "話", tone: "marker", tagline: "Nói theo, ghi âm" },
  { id: "kaiwa", href: "/kaiwa", label: "Kaiwa", glyph: "会", tone: "ink", tagline: "Nhập vai trò chuyện" },
  { id: "kana", href: "/kana", label: "Kana", glyph: "あ", tone: "marker", tagline: "Bảng chữ cái" },
  { id: "trac-nghiem", href: "/trac-nghiem", label: "Kiểm tra", glyph: "問", tone: "seal", tagline: "10 câu nhanh" },
];

export const skillById = (id: SkillId): Skill => SKILLS.find((s) => s.id === id)!;

/** Lớp Tailwind cho khối màu theo tone (nền + chữ đạt tương phản AA). */
export const toneClass: Record<SkillTone, string> = {
  teal: "bg-teal text-paper",
  ink: "bg-ink text-paper",
  seal: "bg-seal text-paper",
  marker: "bg-marker text-ink",
};
