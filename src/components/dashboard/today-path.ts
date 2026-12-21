/**
 * "Đường đi hôm nay" trên trang chính (brief UI v3): 4 trạm gợi ý, không khóa trạm nào. Hàm thuần.
 * (1) Ôn thẻ: xong khi không còn thẻ đến hạn và hôm nay đã học.
 * (2) Thẻ mới: tiến độ theo mục tiêu thẻ mới mỗi ngày.
 * (3) Một kỹ năng gợi ý xoay vòng theo thứ: Thứ Hai ngữ pháp → đọc → nghe → nói → kaiwa (Thứ Bảy lại ngữ pháp…).
 * (4) Kiểm tra nhanh (trắc nghiệm 10 câu).
 * Tên liên kết = chữ hiển thị (nhãn + dòng phụ) + trạng thái sr-only, để tên bắt đầu bằng chữ nhìn thấy (WCAG 2.5.3).
 * Trạm (3), (4) không có trong get_dashboard: mặc định "chưa làm", xong khi `extra` (tải sau, xem
 * `lib/learning/today-done.ts`) báo đã làm hôm nay; ngữ pháp/nói/kaiwa chưa có tín hiệu theo ngày nên chưa bao giờ xong.
 */
import type { DashboardData, DashboardView } from "@/lib/domain/dashboard-view";
import { skillById, type SkillId, type SkillTone } from "@/ui/skills";

export type StationStatus = "done" | "next" | "todo";

export interface Station {
  key: "review" | "new" | "skill" | "quiz";
  href: string;
  /** Nhãn hiện dưới/bên nút tròn. */
  label: string;
  /** Dòng phụ (≥14px). */
  sub: string;
  glyph: string;
  tone: SkillTone;
  status: StationStatus;
  /** 0–100, chỉ trạm thẻ mới. */
  progress?: number;
  /** Phần trạng thái chỉ cho trình đọc màn hình (sr-only, nối sau chữ hiển thị); rỗng nếu chữ hiển thị đã nói đủ. */
  srState: string;
}

/** Kỹ năng gợi ý theo thứ trong tuần (Thứ Hai = vị trí 0). */
export const ROTATION: readonly SkillId[] = ["ngu-phap", "doc", "nghe", "noi", "kaiwa"];

const nf = new Intl.NumberFormat("vi-VN");

/** Kỹ năng gợi ý cho ngày `today` ("YYYY-MM-DD", ngày học). */
export function suggestedSkill(today: string): SkillId {
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Chủ nhật
  const fromMonday = (dow + 6) % 7;
  return ROTATION[fromMonday % ROTATION.length];
}

const STATE_TEXT: Record<StationStatus, string> = { done: "đã xong", next: "nên làm tiếp", todo: "chưa làm" };

/** Tên đầy đủ của trạm (chữ hiển thị + trạng thái), như trình đọc màn hình nghe. */
export function stationName(s: Station): string {
  return [s.label, s.sub].join(" ") + s.srState;
}

export interface PathExtra {
  skillDone?: boolean;
  quizDone?: boolean;
}

export function buildTodayPath(d: DashboardData, view: DashboardView, today: string, extra: PathExtra = {}): Station[] {
  const reviewDone = view.dueToday === 0 && d.studiedToday;
  const p = view.newProgress;
  const newDone = p.goal === 0 || p.done >= p.goal;
  const skill = skillById(suggestedSkill(today));

  const raw: Omit<Station, "status" | "srState">[] = [
    {
      key: "review",
      href: "/on-tap",
      label: "Ôn thẻ",
      sub: reviewDone ? "Đã xong" : view.dueToday > 0 ? `${nf.format(view.dueToday)} thẻ` : "Chưa có thẻ đến hạn",
      glyph: "今",
      tone: "teal",
    },
    {
      key: "new",
      href: "/on-tap",
      label: "Thẻ mới",
      sub: `${nf.format(Math.min(p.done, p.goal))} / ${nf.format(p.goal)}`,
      glyph: "新",
      tone: "marker",
      progress: p.pct,
    },
    {
      key: "skill",
      href: skill.href,
      label: `Luyện ${skill.label.toLowerCase()}`,
      sub: extra.skillDone ? "Đã xong" : "Gợi ý hôm nay",
      glyph: skill.glyph,
      tone: skill.tone,
    },
    { key: "quiz", href: "/trac-nghiem", label: "Kiểm tra nhanh", sub: extra.quizDone ? "Đã xong" : "10 câu", glyph: "問", tone: "seal" },
  ];
  const done = [reviewDone, newDone, !!extra.skillDone, !!extra.quizDone];
  const nextIdx = done.indexOf(false);

  return raw.map((s, i) => {
    const status: StationStatus = done[i] ? "done" : i === nextIdx ? "next" : "todo";
    // Dòng phụ đã là "Đã xong": không đọc lặp.
    const srState = status === "done" && s.sub === "Đã xong" ? "" : `, ${STATE_TEXT[status]}`;
    return { ...s, status, srState };
  });
}
