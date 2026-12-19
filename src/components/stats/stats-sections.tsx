"use client";

import { useMemo } from "react";
import { PASS_PCT } from "@/components/mock-test/stamp";
import { useSaved } from "@/components/saved/use-saved";
import type { LapsedItem } from "@/lib/learning/stats";
import { loadHistory, browserStorage } from "@/lib/mock-test/storage";
import { LAPSED_MIN, mockScores, percent, type HeatGrid, type KindProgress, type QuizScore, type Readiness } from "@/lib/stats";
import { Button } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { SectionTitle } from "@/ui/SectionTitle";

const KIND_LABEL: Record<string, string> = { kanji: "Kanji", vocab: "Từ vựng", grammar: "Ngữ pháp", kana: "Kana" };
const JA_KINDS = new Set(["vocab", "kanji", "kana", "grammar"]);

/** Thanh hai lớp: nhạt = đã học, đậm = nhớ chắc. Chỉ để nhìn; số liệu nằm ở chữ bên cạnh. */
function TwoLayerBar({ p }: { p: KindProgress }) {
  return (
    <div className="stat-bar" aria-hidden="true">
      <span className="stat-bar-learned" style={{ width: `${percent(p.learned, p.total)}%` }} />
      <span className="stat-bar-solid" style={{ width: `${percent(p.solid, p.total)}%` }} />
    </div>
  );
}

function KindRow({ p }: { p: KindProgress }) {
  const name = KIND_LABEL[p.kind];
  return (
    <li className="flex flex-col gap-1.5" data-testid={`ready-${p.kind}`}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-base font-bold">{name}</span>
        <span className="text-base text-ink-2 tabular-nums">{p.total === 0 ? "Chưa có thẻ" : `${p.solid}/${p.total} nhớ chắc (${percent(p.solid, p.total)}%)`}</span>
      </div>
      <TwoLayerBar p={p} />
      {p.total > 0 ? (
        <p className="text-[14px] leading-snug text-ink-2 tabular-nums">
          Đã học {p.learned}/{p.total} ({percent(p.learned, p.total)}%)
        </p>
      ) : null}
    </li>
  );
}

export function ReadinessSection({ readiness }: { readiness: Readiness }) {
  return (
    <section aria-labelledby="stats-ready" className="flex flex-col gap-4">
      <SectionTitle id="stats-ready">Sẵn sàng N5 / N4</SectionTitle>
      <p className="text-base leading-snug text-ink-2">
        &quot;Nhớ chắc&quot; là thẻ bạn đã nhớ lâu: lần ôn kế tiếp được hẹn sau ít nhất 21 ngày. Đây là thước đo việc học trong NiStudy, không
        dự đoán điểm thi thật.
      </p>
      {readiness.levels.map((l) => (
        <Card key={l.level} tone="slab" className="flex flex-col gap-4" data-testid={`ready-${l.level}`}>
          <div className="flex items-end justify-between gap-3">
            <h3 className="text-[24px] leading-[1.2] font-extrabold">{l.level}</h3>
            <p className="text-right tabular-nums">
              <span className="text-[40px] leading-none font-extrabold" data-testid={`ready-pct-${l.level}`}>
                {l.pct}%
              </span>
              <span className="block text-[14px] text-ink-2">sẵn sàng</span>
            </p>
          </div>
          {l.total === 0 ? (
            <p className="text-base text-ink-2">Chưa có thẻ {l.level} để tính.</p>
          ) : (
            <ul className="flex list-none flex-col gap-4 p-0">
              {l.kinds.map((k) => (
                <KindRow key={k.kind} p={k} />
              ))}
            </ul>
          )}
        </Card>
      ))}
      <Card tone="slab" className="flex flex-col gap-3" data-testid="ready-kana-card">
        <h3 className="text-[20px] leading-[1.2] font-extrabold">Bảng kana</h3>
        <ul className="list-none p-0">
          <KindRow p={readiness.kana} />
        </ul>
      </Card>
      <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px] text-ink-2" aria-hidden="true">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-3 w-6 rounded-full" style={{ background: "color-mix(in srgb, var(--teal) 35%, var(--paper))" }} /> Đã học
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-3 w-6 rounded-full bg-teal" /> Nhớ chắc
        </span>
      </p>
    </section>
  );
}

const DAY_LABELS = ["T2", "", "T4", "", "T6", "", "CN"];

export function HeatSection({ heat }: { heat: HeatGrid }) {
  return (
    <section aria-labelledby="stats-heat" className="flex flex-col gap-4">
      <SectionTitle id="stats-heat">Lịch ôn 12 tuần</SectionTitle>
      <Card tone="slab" className="flex flex-col gap-4">
        <p className="text-base" data-testid="heat-summary">
          <strong className="font-extrabold tabular-nums">{heat.total}</strong> lượt ôn trong{" "}
          <strong className="font-extrabold tabular-nums">{heat.activeDays}</strong> ngày có học.
        </p>
        <div className="flex gap-2">
          <div aria-hidden="true" className="grid w-7 shrink-0 grid-rows-7 gap-[3px] text-[14px] leading-none text-ink-2">
            {DAY_LABELS.map((d, i) => (
              <span key={i} className="flex items-center">
                {d}
              </span>
            ))}
          </div>
          <div role="group" aria-label="Lịch ôn 12 tuần gần nhất, mỗi ô là một ngày" className="heat-grid min-w-0 flex-1" data-testid="heat-grid">
            {heat.weeks.flat().map((c) => (
              <div
                key={c.date}
                role="img"
                aria-label={c.label}
                title={c.label}
                className="heat-cell"
                data-date={c.date}
                data-count={c.count}
                data-level={c.level}
                data-future={c.future ? "" : undefined}
              />
            ))}
          </div>
        </div>
        <p className="flex items-center gap-2 text-[14px] text-ink-2" aria-hidden="true">
          Ít
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} className="heat-cell inline-block w-[18px]" data-level={l} />
          ))}
          Nhiều
        </p>
      </Card>
    </section>
  );
}

function LapsedRow({ item, userId }: { item: LapsedItem; userId: string | null }) {
  const { items, toggle } = useSaved(userId);
  const saved = items.some((s) => s.id === item.id);
  return (
    <li>
      <Card tone="slab" className="flex items-start justify-between gap-3" data-testid="lapsed-item" data-card-id={item.id}>
        <div className="min-w-0">
          <p lang={JA_KINDS.has(item.kind) ? "ja" : undefined} className="font-kanji text-[28px] leading-[1.3] font-bold [overflow-wrap:anywhere]">
            {item.text}
          </p>
          {item.reading ? (
            <p lang="ja" className="font-jp text-[18px] leading-snug text-ink-2 [overflow-wrap:anywhere]">
              {item.reading}
            </p>
          ) : null}
          {item.hanViet ? <p className="text-base font-extrabold">{item.hanViet.toLocaleUpperCase("vi")}</p> : null}
          <p className="text-base leading-snug">{item.meaning || "Đang bổ sung"}</p>
          <p className="mt-1 text-[14px] text-ink-2">
            {KIND_LABEL[item.kind] ?? item.kind}
            {item.level ? ` · ${item.level}` : ""} · quên <strong className="tabular-nums">{item.lapses}</strong> lần
          </p>
        </div>
        {item.saved && userId ? (
          <button
            type="button"
            aria-pressed={saved}
            aria-label={saved ? `Bỏ lưu ${item.text}` : `Lưu ${item.text}`}
            data-testid="lapsed-save"
            onClick={() => toggle(item.saved!)}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border-2 border-ink text-[20px] leading-none data-[saved=true]:bg-marker"
            data-saved={saved}
          >
            <span aria-hidden="true">{saved ? "★" : "☆"}</span>
          </button>
        ) : null}
      </Card>
    </li>
  );
}

export function LapsedSection({ items, userId }: { items: LapsedItem[]; userId: string | null }) {
  return (
    <section aria-labelledby="stats-lapsed" className="flex flex-col gap-4">
      <SectionTitle id="stats-lapsed">Thẻ hay quên</SectionTitle>
      {items.length === 0 ? (
        <p className="text-base text-ink-2" data-testid="lapsed-empty">
          Chưa có thẻ nào bị quên từ {LAPSED_MIN} lần trở lên.
        </p>
      ) : (
        <>
          <p className="text-base text-ink-2">Các thẻ bạn đã quên từ {LAPSED_MIN} lần trở lên, nhiều nhất trước (tối đa 20).</p>
          <ul className="flex list-none flex-col gap-4 p-0">
            {items.map((i) => (
              <LapsedRow key={i.id} item={i} userId={userId} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function ScoreRow({ label, pct, detail, mark }: { label: string; pct: number; detail: string; mark?: boolean }) {
  return (
    <li className="flex flex-col gap-1" data-testid="score-row">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <span className="text-base font-bold whitespace-nowrap">{label}</span>
        <span className="text-base tabular-nums">{detail}</span>
      </div>
      <div className="stat-bar" aria-hidden="true">
        <span className="stat-bar-solid" style={{ width: `${pct}%` }} />
        {mark ? <span className="bg-ink" style={{ left: `${PASS_PCT}%`, width: 2 }} /> : null}
      </div>
    </li>
  );
}

export function ScoresSection({ quizzes, userId }: { quizzes: QuizScore[]; userId: string | null }) {
  const mocks = useMemo(() => (userId ? mockScores(loadHistory(browserStorage(), userId), PASS_PCT) : []), [userId]);
  return (
    <section aria-labelledby="stats-scores" className="flex flex-col gap-4">
      <SectionTitle id="stats-scores">Điểm kiểm tra</SectionTitle>
      <Card tone="slab" className="flex flex-col gap-4">
        <h3 className="text-[20px] leading-[1.2] font-extrabold">Trắc nghiệm gần đây</h3>
        {quizzes.length === 0 ? (
          <div data-testid="quiz-empty" className="flex flex-col items-start gap-3">
            <p className="text-base text-ink-2">Chưa có lần trắc nghiệm nào.</p>
            <Button href="/trac-nghiem" variant="secondary">
              Làm trắc nghiệm
            </Button>
          </div>
        ) : (
          <ul className="flex list-none flex-col gap-4 p-0" data-testid="quiz-list">
            {quizzes.map((q, i) => (
              <ScoreRow key={i} label={q.date} pct={q.pct} detail={`${q.correct}/${q.total} câu (${q.pct}%)`} />
            ))}
          </ul>
        )}
      </Card>
      <Card tone="slab" className="flex flex-col gap-4">
        <h3 className="text-[20px] leading-[1.2] font-extrabold">Thi thử</h3>
        {mocks.length === 0 ? (
          <div data-testid="mock-empty" className="flex flex-col items-start gap-3">
            <p className="text-base text-ink-2">Chưa có bài thi thử nào trên thiết bị này.</p>
            <Button href="/thi-thu" variant="secondary">
              Thi thử
            </Button>
          </div>
        ) : (
          <>
            <ul className="flex list-none flex-col gap-4 p-0" data-testid="mock-list">
              {mocks.map((m, i) => (
                <ScoreRow
                  key={i}
                  label={`${m.date} · ${m.level}`}
                  pct={m.pct}
                  mark
                  detail={`${m.pct}% (${m.correct}/${m.total}) · ${m.pass ? `đạt mốc ${PASS_PCT}%` : `chưa tới mốc ${PASS_PCT}%`}`}
                />
              ))}
            </ul>
            <p className="text-[14px] leading-snug text-ink-2">Vạch đen là mốc tự đánh giá {PASS_PCT}%, không phải thang điểm JLPT.</p>
          </>
        )}
      </Card>
    </section>
  );
}
