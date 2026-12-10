// Nhận diện kỹ năng dùng chung: mỗi kỹ năng một chữ Nhật lớn và một màu riêng (v3; kaiwa dùng mực).
// Màu đi theo kỹ năng xuyên suốt app: thanh điều hướng, trang chính, trang /hoc, danh sách bài, đầu trang chi tiết, thẻ ôn.

export type SkillId = "on-tap" | "kana" | "ngu-phap" | "doc" | "nghe" | "noi" | "kaiwa" | "trac-nghiem";

export type SkillTone = "teal" | "ink" | "seal" | "marker" | "indigo" | "umber" | "sky" | "plum";

export interface Skill {
  id: SkillId;
  href: string;
  label: string; // tên ngắn trên điều hướng
  glyph: string; // chữ Nhật đại diện, hiển thị lớn, aria-hidden
  tone: SkillTone; // nền khối màu; chữ trên nền: marker → ink, còn lại → paper
  tagline: string; // ≤ 6 chữ, không thuật ngữ
}

export const SKILLS: readonly Skill[] = [
  { id: "on-tap", href: "/on-tap", label: "Ôn tập", glyph: "今", tone: "teal", tagline: "Thẻ cần ôn hôm nay" },
  { id: "ngu-phap", href: "/ngu-phap", label: "Ngữ pháp", glyph: "文", tone: "indigo", tagline: "Ghép câu cho đúng" },
  { id: "doc", href: "/doc", label: "Đọc", glyph: "読", tone: "umber", tagline: "Đọc đoạn văn ngắn" },
  { id: "nghe", href: "/nghe", label: "Nghe", glyph: "聞", tone: "sky", tagline: "Nghe hội thoại" },
  { id: "noi", href: "/noi", label: "Nói", glyph: "話", tone: "plum", tagline: "Nói theo, ghi âm" },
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
  indigo: "bg-indigo text-paper",
  umber: "bg-umber text-paper",
  sky: "bg-sky text-paper",
  plum: "bg-plum text-paper",
};
