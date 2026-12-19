// Nhận diện kỹ năng dùng chung: mỗi kỹ năng một chữ Nhật lớn và một màu riêng (v3; kaiwa dùng mực).
// Màu đi theo kỹ năng xuyên suốt app: thanh điều hướng, trang chính, trang /hoc, danh sách bài, đầu trang chi tiết, thẻ ôn.

export type SkillId = "on-tap" | "kana" | "ngu-phap" | "doc" | "nghe" | "noi" | "kaiwa" | "trac-nghiem" | "luyen-tu" | "da-luu" | "thong-ke" | "lo-trinh";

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
  { id: "luyen-tu", href: "/luyen-tu", label: "Luyện từ", glyph: "遊", tone: "marker", tagline: "Ghép thẻ, phản xạ" },
  { id: "da-luu", href: "/da-luu", label: "Đã lưu", glyph: "栞", tone: "teal", tagline: "Từ bạn đã đánh dấu" },
  { id: "lo-trinh", href: "/lo-trinh", label: "Lộ trình", glyph: "道", tone: "teal", tagline: "Học theo từng bài" },
  { id: "thong-ke", href: "/thong-ke", label: "Thống kê", glyph: "績", tone: "sky", tagline: "Tiến độ và điểm số" },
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

/** Màu bóng đáy (`--press-edge`) của khối lún theo tone: màu kỹ năng pha đậm hơn. Dùng với `.press-3d`. */
export const toneEdge: Record<SkillTone, string> = {
  teal: "color-mix(in srgb, var(--teal) 60%, #000)",
  ink: "#000",
  seal: "color-mix(in srgb, var(--seal) 60%, #000)",
  marker: "color-mix(in srgb, var(--marker) 55%, #000)",
  indigo: "color-mix(in srgb, var(--indigo) 55%, #000)",
  umber: "color-mix(in srgb, var(--umber) 55%, #000)",
  sky: "color-mix(in srgb, var(--sky) 60%, #000)",
  plum: "color-mix(in srgb, var(--plum) 55%, #000)",
};
