import type { ReactNode } from "react";
import { Button } from "@/ui/Button";
import { Fold } from "@/ui/Fold";
import type { ReviewItem } from "./review-types";

type Obj = Record<string, unknown>;
const asObjs = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter((x): x is Obj => !!x && typeof x === "object") : []);
const s = (v: unknown) => (typeof v === "string" ? v : "");
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

function Ja({ children }: { children: ReactNode }) {
  return (
    <span lang="ja" className="font-jp text-[18px]">
      {children}
    </span>
  );
}

/** Dòng lựa chọn: đáp án đúng có dấu và chữ, không chỉ dựa vào màu. */
function Choice({ ja, vi, correct }: { ja: string; vi?: string; correct: boolean }) {
  return (
    <li className={`rounded-[12px] border-2 px-3 py-2 ${correct ? "border-good bg-good/10 font-bold" : "border-ring"}`}>
      {correct ? <span className="mr-2 text-[14px]">✓ Đáp án đúng:</span> : null}
      <Ja>{ja}</Ja>
      {vi ? <span className="ml-2 text-[14px] font-normal text-ink-2">{vi}</span> : null}
    </li>
  );
}

function Lines({ rows, speakers }: { rows: Obj[]; speakers?: Record<string, string> }) {
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r, i) => (
        <li key={i}>
          {speakers && typeof r.speaker === "string" ? <span className="mr-2 text-[14px] font-bold">{speakers[r.speaker] ?? r.speaker}:</span> : null}
          <Ja>{s(r.ja)}</Ja>
          <p className="text-[14px] text-ink-2">{s(r.vi)}</p>
        </li>
      ))}
    </ul>
  );
}

function Questions({ qs }: { qs: Obj[] }) {
  return (
    <div className="flex flex-col gap-4">
      {qs.map((q, i) => {
        const choices = strs(q.choices);
        const vi = strs(q.choices_vi);
        return (
          <div key={i}>
            <p>
              <span className="font-bold">Câu {i + 1}. </span>
              <Ja>{s(q.prompt_ja)}</Ja>
            </p>
            <p className="text-[14px] text-ink-2">{s(q.prompt_vi)}</p>
            <ul className="mt-2 flex flex-col gap-2">
              {choices.map((c, j) => (
                <Choice key={j} ja={c} vi={vi[j]} correct={q.answer === j} />
              ))}
            </ul>
            {q.explain_vi ? <p className="mt-1 text-[14px] text-ink-2">Giải thích: {s(q.explain_vi)}</p> : null}
          </div>
        );
      })}
    </div>
  );
}

function Grammar({ d }: { d: Obj }) {
  const exercises = asObjs(d.exercises);
  const notes = strs(d.notes);
  return (
    <>
      <p className="text-base">
        <Ja>{s(d.pattern)}</Ja> <span className="text-ink-2">— {s(d.meaning_vi)}</span>
      </p>
      <Fold title="Giải thích" hint={`${asObjs(d.explanation).length} đoạn`} defaultOpen>
        <div className="flex flex-col gap-3">
          {asObjs(d.explanation).map((x, i) => (
            <div key={i}>
              {x.heading ? <p className="font-bold">{s(x.heading)}</p> : null}
              <p className="text-base">{s(x.body)}</p>
            </div>
          ))}
          {notes.length ? (
            <ul className="list-disc pl-5 text-base">
              {notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </Fold>
      <Fold title="Ví dụ" hint={`${asObjs(d.examples).length} câu`}>
        <Lines rows={asObjs(d.examples)} />
      </Fold>
      <Fold title="Bài tập" hint={`${exercises.length} bài`}>
        <div className="flex flex-col gap-4">
          {exercises.map((x, i) => (
            <div key={i}>
              <p>
                <span className="font-bold">Bài {i + 1}. </span>
                <Ja>{s(x.prompt_ja)}</Ja>
              </p>
              <p className="text-[14px] text-ink-2">{s(x.vi)}</p>
              <ul className="mt-2 flex flex-col gap-2">
                {strs(x.choices).map((c, j) => (
                  <Choice key={j} ja={c} correct={c === x.answer} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Fold>
    </>
  );
}

function speakerMap(d: Obj): Record<string, string> {
  return Object.fromEntries(asObjs(d.speakers).map((x) => [s(x.id), `${s(x.name)} (${s(x.name_vi)})`]));
}

function Passage({ d, listening }: { d: Obj; listening: boolean }) {
  const speakers = speakerMap(d);
  const paragraphs = Array.isArray(d.paragraphs) ? (d.paragraphs as unknown[]).map(asObjs) : [];
  const glossary = asObjs(d.glossary);
  return (
    <>
      <p className="text-base">
        <Ja>{s(d.title_ja)}</Ja> <span className="text-ink-2">· {s(d.topic)}</span>
      </p>
      {listening && d.scene_vi ? <p className="text-base text-ink-2">Bối cảnh: {s(d.scene_vi)}</p> : null}
      <Fold title={listening ? "Lời thoại" : "Bài đọc"} defaultOpen>
        <div className="flex flex-col gap-4">
          {paragraphs.map((p, i) => (
            <Lines key={i} rows={p} speakers={listening ? speakers : undefined} />
          ))}
        </div>
      </Fold>
      <Fold title="Từ vựng" hint={`${glossary.length} từ`}>
        <ul className="flex flex-col gap-1">
          {glossary.map((g, i) => (
            <li key={i}>
              <Ja>{s(g.word)}</Ja>{" "}
              <span lang="ja" className="font-jp text-[14px] text-ink-2">
                {s(g.reading)}
              </span>{" "}
              — {s(g.vi)}
            </li>
          ))}
        </ul>
      </Fold>
      <Fold title="Câu hỏi" hint={`${asObjs(d.questions).length} câu`} defaultOpen>
        <Questions qs={asObjs(d.questions)} />
      </Fold>
    </>
  );
}

function Kaiwa({ d }: { d: Obj }) {
  const speakers = speakerMap(d);
  return (
    <>
      <p className="text-base text-ink-2">
        {s(d.scene_vi)} {s(d.role_vi)}
      </p>
      <Fold title="Kịch bản" hint={`${asObjs(d.turns).length} lượt`} defaultOpen>
        <ul className="flex flex-col gap-3">
          {asObjs(d.turns).map((t, i) =>
            t.speaker === "u" ? (
              <li key={i}>
                <p className="text-[14px] font-bold">{speakers.u ?? "Bạn"} chọn:</p>
                <ul className="mt-1 flex flex-col gap-2">
                  {asObjs(t.options).map((o, j) => (
                    <Choice key={j} ja={s(o.ja)} vi={`${s(o.vi)} — ${s(o.feedback_vi)}`} correct={o.correct === true} />
                  ))}
                </ul>
              </li>
            ) : (
              <li key={i}>
                <span className="mr-2 text-[14px] font-bold">{speakers.p ?? "Người kia"}:</span>
                <Ja>{s(t.ja)}</Ja>
                <p className="text-[14px] text-ink-2">{s(t.vi)}</p>
              </li>
            ),
          )}
        </ul>
      </Fold>
    </>
  );
}

/** Thẻ soát nội dung JSON: hiện đủ thứ cần đọc để duyệt; chỉ đổi trạng thái, sửa nội dung bằng editor. */
export function JsonDetail({ item, busy, onAct }: { item: ReviewItem; busy: boolean; onAct: (s: "nhap" | "duyet") => void }) {
  const d = (item.data ?? {}) as Obj;
  const approved = item.status === "duyet";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[20px] leading-[1.25] font-bold">{s(d.title)}</h2>
          <p className="text-[14px] text-ink-2">
            {item.level} · {approved ? "Đã duyệt" : "Nháp"} · {item.id}
          </p>
          <p className="text-[14px] break-all text-ink-2">
            File: <code>{item.file}</code>
          </p>
        </div>
        {approved ? (
          <Button variant="secondary" disabled={busy} onClick={() => onAct("nhap")}>
            Bỏ duyệt
          </Button>
        ) : (
          <Button disabled={busy} onClick={() => onAct("duyet")}>
            Duyệt
          </Button>
        )}
      </div>
      <Fold title="Nội dung" hint="bấm để mở">
        <div className="flex flex-col gap-3 pt-1">
          {item.kind === "grammar" ? <Grammar d={d} /> : null}
          {item.kind === "reading" || item.kind === "listening" ? <Passage d={d} listening={item.kind === "listening"} /> : null}
          {item.kind === "kaiwa" ? <Kaiwa d={d} /> : null}
        </div>
      </Fold>
    </div>
  );
}
