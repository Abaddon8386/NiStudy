"use client";

import { ChipGroup } from "@/ui/ChipGroup";
import { Button } from "@/ui/Button";
import { LessonHero } from "@/ui/LessonHero";
import { Notice } from "@/ui/Notice";
import { shortfalls, type HistoryEntry, type MockLevel, type MockTest } from "@/lib/mock-test";
import "./mock-test.css";

export type PlanState = { status: "loading" } | { status: "error" } | { status: "ready"; test: MockTest };

const LEVELS: { value: MockLevel; label: string }[] = [
  { value: "N5", label: "N5" },
  { value: "N4", label: "N4" },
];

function when(ts: number): string {
  try {
    return new Date(ts).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return "";
  }
}

/** Màn bắt đầu: chọn cấp, xem cấu trúc, lịch sử 5 lần gần nhất. */
export function StartScreen({
  level,
  onLevel,
  plan,
  onRetryPlan,
  onStart,
  starting,
  history,
  onReview,
  notice,
}: {
  level: MockLevel;
  onLevel: (l: MockLevel) => void;
  plan: PlanState;
  onRetryPlan: () => void;
  onStart: () => void;
  starting: boolean;
  history: HistoryEntry[];
  onReview: (e: HistoryEntry) => void;
  notice?: string | null;
}) {
  const short = plan.status === "ready" ? shortfalls(plan.test) : [];
  const empty = plan.status === "ready" && plan.test.sections.every((s) => s.questions.length === 0);
  const recent = history.slice(0, 5);

  return (
    <main id="noi-dung" tabIndex={-1} className="flex flex-col px-4 pt-4 pb-10 lg:px-10 lg:pt-10">
      <Button href="/trac-nghiem" variant="ghost" className="-ml-4 mb-1 self-start">
        <span aria-hidden="true">←</span>
        Về Kiểm tra
      </Button>
      <div className="mx-auto w-full lg:max-w-[760px]">
        <LessonHero
          skill="trac-nghiem"
          size="list"
          eyebrow="Mô phỏng cấu trúc bài thi JLPT"
          title="Thi thử"
          subtitle="Một bài tổng hợp 40 phút, chấm theo từng phần. Không phải đề chính thức."
        />

        {notice ? (
          <Notice tone="info" role="status" className="mt-6">
            <span data-testid="mock-notice">{notice}</span>
          </Notice>
        ) : null}

        <div className="mt-6 mt-ticket-wrap">
          <div className="mt-ticket rounded-[24px] bg-paper">
            <div className="p-5 lg:p-7">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  data-glyph="受験票"
                  className="font-kanji grid h-14 w-12 shrink-0 place-items-center rounded-[10px] bg-seal px-1 text-center text-[15px] leading-[1.1] font-semibold text-paper [writing-mode:vertical-rl] after:content-[attr(data-glyph)]"
                />
                <div className="min-w-0">
                  <p className="text-[14px] font-bold tracking-wide text-ink-2">PHIẾU DỰ THI</p>
                  <p className="text-[20px] leading-[1.25] font-extrabold">Thi thử {level} · 40 phút</p>
                </div>
              </div>
              <div className="mt-5">
                <ChipGroup legend="Chọn cấp" name="mock-level" value={level} options={LEVELS} onChange={onLevel} />
              </div>
              <section aria-labelledby="mock-structure" className="mt-5">
                <h2 id="mock-structure" className="text-[20px] leading-[1.25] font-bold">
                  Cấu trúc bài
                </h2>
                <ol className="m-0 mt-3 flex list-none flex-col gap-2 p-0" data-testid="mock-structure">
                  {(plan.status === "ready"
                    ? plan.test.sections.map((s) => ({ id: s.id, title: s.title, actual: s.actual, target: s.target, unit: s.unit, qs: s.questions.length }))
                    : (
                        [
                          { id: "vocab", title: "Chữ và từ vựng", target: 12, unit: "câu" },
                          { id: "grammar", title: "Ngữ pháp", target: 8, unit: "câu" },
                          { id: "reading", title: "Đọc hiểu", target: 2, unit: "bài" },
                          { id: "listening", title: "Nghe", target: 2, unit: "bài" },
                        ] as const
                      ).map((s) => ({ ...s, actual: s.target, qs: -1 }))
                  ).map((s, i) => {
                    return (
                      <li key={s.id} className="flex items-center gap-3 border-b-2 border-hair py-3 last:border-b-0">
                        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-[14px] font-bold text-paper">
                          {i + 1}
                        </span>
                        <span className="min-w-0 flex-1 text-base font-bold">{s.title}</span>
                        <span className="text-base">
                          {s.actual} {s.unit}
                          {s.unit === "bài" && s.qs >= 0 ? ` · ${s.qs} câu` : ""}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </section>
            {plan.status === "error" ? (
              <div className="mt-5">
                <Notice tone="error">Chưa tải được nội dung đề, cần kết nối mạng.</Notice>
                <Button className="mt-3" variant="secondary" onClick={onRetryPlan}>
                  Thử lại
                </Button>
              </div>
            ) : null}
            {short.length > 0 ? (
              <div className="mt-5" data-testid="mock-shortfall">
                <Notice tone="warn">
                  Cấp {level} chưa đủ nội dung cho đề đầy đủ nên đề này ngắn hơn:{" "}
                  {short.map((s) => `${s.title} có ${s.actual}/${s.target} ${s.unit}`).join("; ")}.
                </Notice>
              </div>
            ) : null}
            {empty ? (
              <div className="mt-5">
                <Notice tone="error">Cấp {level} chưa có nội dung nào để thi thử.</Notice>
              </div>
            ) : null}
            </div>
            <div className="mt-perf mx-6" aria-hidden="true" />
            <div className="mt-stub flex items-center px-5 lg:px-7">
              <Button variant="lift" size="lg" className="w-full sm:w-auto sm:min-w-[260px]" disabled={plan.status !== "ready" || empty} loading={starting} onClick={onStart}>
                {plan.status === "loading" ? "Đang chuẩn bị đề…" : "Bắt đầu"}
              </Button>
            </div>
          </div>
        </div>

        <section aria-label="Lưu ý" className="mt-6">
          <ul className="ml-5 list-disc text-base">
            <li>Thời gian 40 phút, đồng hồ luôn hiện ở đầu trang; hết giờ tự nộp.</li>
            <li>Khi làm bài không hiện đúng/sai. Có thể quay lại phần trước.</li>
            <li>Phần Nghe: mỗi bài nghe tối đa 2 lần, lời thoại chỉ hiện sau khi nộp.</li>
            <li>Không cộng XP và không đổi lịch ôn. Kết quả lưu trên thiết bị này.</li>
          </ul>
        </section>

        {recent.length > 0 ? (
          <section aria-labelledby="mock-history" className="mt-10">
            <h2 id="mock-history" className="border-t-2 border-ink pt-4 text-[20px] leading-[1.25] font-bold">
              Lần thi gần đây
            </h2>
            <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0" data-testid="mock-history">
              {recent.map((e) => (
                <li key={`${e.seed}-${e.finishedAt}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[22px] bg-sand px-4 py-3 lg:bg-paper">
                  <span className="text-base font-bold">{e.level}</span>
                  <span className="min-w-0 flex-1 text-base">
                    {e.correct}/{e.total} câu đúng
                    {e.timedOut ? " (hết giờ)" : ""}
                    <span className="block text-[14px] text-ink-2">{when(e.finishedAt)}</span>
                  </span>
                  <Button variant="secondary" onClick={() => onReview(e)}>
                    Xem lại
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  );
}
