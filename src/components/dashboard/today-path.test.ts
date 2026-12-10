import { describe, expect, it } from "vitest";
import { buildDashboardView, type DashboardData } from "@/lib/domain/dashboard-view";
import { buildTodayPath, stationName, suggestedSkill } from "./today-path";

const base: DashboardData = {
  dueCount: 22,
  newDoneToday: 6,
  newPerDay: 10,
  reviewLimit: 100,
  streak: 3,
  totalDays: 9,
  xpTotal: 100,
  xpToday: 0,
  medianSeconds: null,
  examDate: null,
  studiedToday: false,
  level: "N5",
  studyDays: [],
};
const TODAY = "2026-12-09"; // Thứ Tư
const path = (d: Partial<DashboardData>, today = TODAY) => {
  const data = { ...base, ...d };
  return buildTodayPath(data, buildDashboardView(data, today), today);
};

describe("suggestedSkill", () => {
  it("xoay vòng theo thứ: Thứ Hai ngữ pháp, Thứ Ba đọc, … Thứ Sáu kaiwa, Thứ Bảy ngữ pháp, Chủ nhật đọc", () => {
    expect(suggestedSkill("2026-12-07")).toBe("ngu-phap");
    expect(suggestedSkill("2026-12-08")).toBe("doc");
    expect(suggestedSkill("2026-12-09")).toBe("nghe");
    expect(suggestedSkill("2026-12-10")).toBe("noi");
    expect(suggestedSkill("2026-12-11")).toBe("kaiwa");
    expect(suggestedSkill("2026-12-12")).toBe("ngu-phap");
    expect(suggestedSkill("2026-12-13")).toBe("doc");
  });
});

describe("buildTodayPath", () => {
  it("4 trạm theo thứ tự, trạm đầu chưa xong là trạm kế", () => {
    const s = path({});
    expect(s.map((x) => x.key)).toEqual(["review", "new", "skill", "quiz"]);
    expect(s.map((x) => x.status)).toEqual(["next", "todo", "todo", "todo"]);
    expect(stationName(s[0])).toBe("Ôn thẻ 22 thẻ, nên làm tiếp");
    expect(s[1]).toMatchObject({ sub: "6 / 10", progress: 60 });
    expect(stationName(s[1])).toBe("Thẻ mới 6 / 10, chưa làm");
    expect(s[2]).toMatchObject({ href: "/nghe", label: "Luyện nghe", glyph: "聞", tone: "sky" });
    expect(s[3]).toMatchObject({ href: "/trac-nghiem" });
    expect(stationName(s[3])).toBe("Kiểm tra nhanh 10 câu, chưa làm");
  });

  it("ôn thẻ xong khi hết thẻ đến hạn và đã học; trạm kế chuyển sang thẻ mới", () => {
    const s = path({ dueCount: 0, studiedToday: true });
    expect(s[0]).toMatchObject({ status: "done", sub: "Đã xong" });
    expect(stationName(s[0])).toBe("Ôn thẻ Đã xong");
    expect(s[1].status).toBe("next");
  });

  it("hết thẻ đến hạn nhưng chưa học: chưa tính là xong", () => {
    const s = path({ dueCount: 0, studiedToday: false });
    expect(s[0]).toMatchObject({ status: "next", sub: "Chưa có thẻ đến hạn" });
  });

  it("đủ thẻ mới (hoặc mục tiêu 0) thì trạm thẻ mới xong; kỹ năng gợi ý là trạm kế", () => {
    const s = path({ dueCount: 0, studiedToday: true, newDoneToday: 10 });
    expect(s.map((x) => x.status)).toEqual(["done", "done", "next", "todo"]);
    expect(s[1].progress).toBe(100);
    expect(path({ newPerDay: 0, dueCount: 0, studiedToday: true })[1].status).toBe("done");
  });

  it("học vượt mục tiêu: dòng phụ không quá mục tiêu", () => {
    expect(path({ newDoneToday: 14 })[1].sub).toBe("10 / 10");
  });

  it("chỉ có đúng một trạm kế", () => {
    for (const d of [{}, { dueCount: 0, studiedToday: true }, { newDoneToday: 10 }]) {
      expect(path(d).filter((x) => x.status === "next")).toHaveLength(1);
    }
  });
});
