"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/ui/Button";
import { ChipGroup } from "@/ui/ChipGroup";
import { Notice } from "@/ui/Notice";
import { TextField } from "@/ui/TextField";
import { JsonDetail } from "./json-detail";
import { searchText, type ReviewItem, type ReviewKind } from "./review-types";

const KIND_TABS: { value: ReviewKind; label: string }[] = [
  { value: "kanji", label: "Kanji" },
  { value: "vocab", label: "Từ vựng" },
  { value: "grammar", label: "Ngữ pháp" },
  { value: "reading", label: "Đọc" },
  { value: "listening", label: "Nghe" },
  { value: "kaiwa", label: "Kaiwa" },
];
const PAGE_SIZE = 50;
const isCsv = (k: ReviewKind) => k === "kanji" || k === "vocab";

type Counts = Record<ReviewKind, { total: number; approved: number }>;
type Draft = { meaning_vi: string; han_viet_main: string; ghi_chu: string };
type Level = "all" | "N5" | "N4";
type StatusFilter = "nhap" | "duyet" | "all";

const draftOf = (it: ReviewItem): Draft => ({
  meaning_vi: it.fields?.meaning_vi ?? "",
  han_viet_main: it.fields?.han_viet_main ?? "",
  ghi_chu: it.fields?.ghi_chu ?? "",
});

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(json.error ?? `Lỗi ${res.status}`);
  return json;
}

/** `endpoint` do trang máy chủ truyền vào để chuỗi đường dẫn API không nằm trong mã gửi tới trình duyệt ở bản build. */
export function ReviewApp({ endpoint }: { endpoint: string }) {
  const [kind, setKind] = useState<ReviewKind>("kanji");
  const [level, setLevel] = useState<Level>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("nhap");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const pendingFocus = useRef<string | null>(null);

  useEffect(() => {
    api<{ counts: Counts }>(endpoint)
      .then((r) => setCounts(r.counts))
      .catch((e: Error) => setError(e.message));
  }, [endpoint]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    setMessage("");
    api<{ items: ReviewItem[] }>(`${endpoint}?loai=${kind}`)
      .then((r) => {
        if (!alive) return;
        setItems(r.items);
        setDrafts({});
        setPage(0);
      })
      .catch((e: Error) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [kind, endpoint]);

  const filtered = useMemo(() => {
    const q = query.normalize("NFC").trim().toLowerCase();
    return items.filter(
      (it) =>
        (level === "all" || it.level === level) &&
        (statusFilter === "all" || it.status === statusFilter) &&
        (q === "" || searchText(it).includes(q)),
    );
  }, [items, level, statusFilter, query]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const cur = Math.min(page, pages - 1);
  const visible = filtered.slice(cur * PAGE_SIZE, (cur + 1) * PAGE_SIZE);

  // Chuyển focus sang ô nghĩa của mục kế sau khi danh sách cập nhật.
  useEffect(() => {
    if (!pendingFocus.current) return;
    document.getElementById(`m-${pendingFocus.current}`)?.focus();
    pendingFocus.current = null;
  }, [items]);

  const setDraft = (it: ReviewItem, patch: Partial<Draft>) =>
    setDrafts((d) => ({ ...d, [it.id]: { ...(d[it.id] ?? draftOf(it)), ...patch } }));

  const act = useCallback(
    async (it: ReviewItem, status: "nhap" | "duyet" | null, focusId?: string) => {
      setBusy(it.id);
      setError("");
      setMessage("");
      const body: Record<string, string> = { loai: it.kind, id: it.id };
      if (status) body.trang_thai = status;
      if (isCsv(it.kind)) {
        const d = drafts[it.id] ?? draftOf(it);
        body.meaning_vi = d.meaning_vi;
        body.ghi_chu = d.ghi_chu;
        if (it.kind === "kanji") body.han_viet_main = d.han_viet_main;
      }
      try {
        const r = await api<{ item: ReviewItem }>(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (focusId) pendingFocus.current = focusId;
        setItems((all) => all.map((x) => (x.id === it.id ? r.item : x)));
        setDrafts((d) => {
          const { [it.id]: _gone, ...rest } = d;
          void _gone;
          return rest;
        });
        if (r.item.status !== it.status) {
          setCounts((c) =>
            c ? { ...c, [it.kind]: { ...c[it.kind], approved: c[it.kind].approved + (r.item.status === "duyet" ? 1 : -1) } } : c,
          );
        }
        const verb = r.item.status === "duyet" ? (it.status === "duyet" ? "Đã lưu" : "Đã duyệt") : it.status === "duyet" ? "Đã bỏ duyệt" : "Đã lưu";
        setMessage(`${verb}: ${it.id}`);
      } catch (e) {
        setError(`${it.id}: ${(e as Error).message}`);
      } finally {
        setBusy(null);
      }
    },
    [drafts, endpoint],
  );

  const onKey = (e: React.KeyboardEvent, it: ReviewItem) => {
    if (!((e.ctrlKey || e.metaKey) && e.key === "Enter")) return;
    e.preventDefault();
    if (busy) return;
    const idx = visible.findIndex((x) => x.id === it.id);
    const next = visible[idx + 1];
    void act(it, "duyet", next?.id);
  };

  const total = counts?.[kind];

  return (
    <main id="noi-dung" tabIndex={-1} className="mx-auto flex w-full max-w-[960px] flex-col gap-5 bg-paper px-4 pt-6 pb-40 min-[480px]:px-6">
      <header>
        <h1 className="text-[28px] leading-[1.2] font-bold">Duyệt nội dung nháp</h1>
        <p className="mt-1 text-base text-ink-2">
          Chỉ có khi chạy <code>pnpm dev</code>. Mỗi lần bấm Duyệt hoặc Lưu ghi thẳng vào file nguồn trong <code>data/vi/</code>. Ctrl+Enter trong ô nhập
          là Duyệt và nhảy sang mục kế.
        </p>
      </header>

      <div role="tablist" aria-label="Loại nội dung" className="flex flex-wrap gap-2">
        {KIND_TABS.map((t) => {
          const c = counts?.[t.value];
          const selected = kind === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setKind(t.value)}
              className={`min-h-11 rounded-full border-2 border-ink px-4 text-base font-bold ${selected ? "bg-ink text-paper" : "bg-paper hover:bg-sand"}`}
            >
              {t.label}
              {c ? <span className="ml-2 text-[14px] font-medium">{c.approved}/{c.total}</span> : null}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_auto_auto] sm:items-end">
        <TextField
          label="Tìm (id, chữ Nhật, nghĩa)"
          value={query}
          onChange={(v) => {
            setQuery(v);
            setPage(0);
          }}
          type="search"
          autoComplete="off"
        />
        <ChipGroup<Level>
          legend="Cấp"
          name="level"
          value={level}
          onChange={(v) => {
            setLevel(v);
            setPage(0);
          }}
          options={[
            { value: "all", label: "Tất cả" },
            { value: "N5", label: "N5" },
            { value: "N4", label: "N4" },
          ]}
        />
        <ChipGroup<StatusFilter>
          legend="Trạng thái"
          name="status"
          value={statusFilter}
          onChange={(v) => {
            setStatusFilter(v);
            setPage(0);
          }}
          options={[
            { value: "nhap", label: "Nháp" },
            { value: "duyet", label: "Đã duyệt" },
            { value: "all", label: "Tất cả" },
          ]}
        />
      </div>

      <div className="min-h-[3.5rem]" aria-live="polite">
        {error ? <Notice tone="error">{error}</Notice> : message ? <Notice tone="success" role="status">{message}</Notice> : null}
      </div>

      <p className="text-[14px] text-ink-2">
        {loading ? "Đang tải…" : `${filtered.length} mục khớp bộ lọc`}
        {total ? ` · đã duyệt ${total.approved}/${total.total}` : ""}
        {` · trang ${cur + 1}/${pages}`}
      </p>

      <ul className="flex flex-col gap-3">
        {visible.map((it) => (
          <li key={it.id} className="rounded-[20px] border-2 border-ring bg-paper p-4">
            {isCsv(it.kind) ? (
              <CsvRow
                item={it}
                draft={drafts[it.id] ?? draftOf(it)}
                busy={busy === it.id}
                onChange={(p) => setDraft(it, p)}
                onKey={(e) => onKey(e, it)}
                onAct={(s) => void act(it, s)}
              />
            ) : (
              <JsonDetail item={it} busy={busy === it.id} onAct={(s) => void act(it, s)} />
            )}
          </li>
        ))}
        {!loading && visible.length === 0 ? <li className="text-base text-ink-2">Không có mục nào khớp.</li> : null}
      </ul>

      {pages > 1 ? (
        <nav aria-label="Phân trang" className="flex items-center justify-between gap-3">
          <Button variant="secondary" disabled={cur === 0} onClick={() => setPage(cur - 1)}>
            Trang trước
          </Button>
          <span className="text-base">
            {cur + 1} / {pages}
          </span>
          <Button variant="secondary" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)}>
            Trang sau
          </Button>
        </nav>
      ) : null}

      <aside className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-ink bg-sand px-4 py-3 text-[14px] leading-[1.5]">
        <p className="mx-auto max-w-[960px]">
          Sau khi duyệt, chạy theo thứ tự: <code>corepack pnpm@12.17.0 data:build -- --raw ~/.local/share/nihongo-data/raw</code>, <code>corepack pnpm@12.17.0 data:check</code>,{" "}
          <code>corepack pnpm@12.17.0 data:import</code>, rồi commit.
        </p>
      </aside>
    </main>
  );
}

function CsvRow({
  item,
  draft,
  busy,
  onChange,
  onKey,
  onAct,
}: {
  item: ReviewItem;
  draft: Draft;
  busy: boolean;
  onChange: (p: Partial<Draft>) => void;
  onKey: (e: React.KeyboardEvent) => void;
  onAct: (s: "nhap" | "duyet" | null) => void;
}) {
  const f = item.fields ?? {};
  const isKanji = item.kind === "kanji";
  const approved = item.status === "duyet";
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(item));
  const jp = isKanji ? f.card_id?.replace("kanji:", "") : f.word;
  return (
    <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
      <div>
        <p lang="ja" className={`text-[56px] leading-none ${isKanji ? "font-kanji font-semibold" : "font-jp font-medium"}`}>
          {jp}
        </p>
        {!isKanji ? <p lang="ja" className="mt-2 text-[18px] font-jp">{f.reading}</p> : null}
        <p className="mt-2 text-[14px] text-ink-2">
          {item.level} · {approved ? "Đã duyệt" : "Nháp"}
        </p>
        <p className="mt-1 text-[14px] break-all text-ink-2">{item.id}</p>
      </div>
      <div className="flex flex-col gap-3">
        {isKanji ? (
          <TextField id={`h-${item.id}`} label="Âm Hán Việt" value={draft.han_viet_main} onChange={(v) => onChange({ han_viet_main: v })} onKeyDown={onKey} maxLength={200} />
        ) : null}
        <TextField id={`m-${item.id}`} label="Nghĩa tiếng Việt" value={draft.meaning_vi} onChange={(v) => onChange({ meaning_vi: v })} onKeyDown={onKey} maxLength={200} />
        <TextField id={`g-${item.id}`} label={isKanji ? "Ghi chú / ví dụ" : "Ghi chú"} value={draft.ghi_chu} onChange={(v) => onChange({ ghi_chu: v })} onKeyDown={onKey} maxLength={200} />
        <p className="text-[14px] text-ink-2">Người biên soạn: {f.nguoi_bien_soan}</p>
        <div className="flex flex-wrap gap-2">
          {!approved ? (
            <Button disabled={busy} onClick={() => onAct("duyet")} kbd="Ctrl+Enter">
              Duyệt
            </Button>
          ) : (
            <Button variant="secondary" disabled={busy} onClick={() => onAct("nhap")}>
              Bỏ duyệt
            </Button>
          )}
          <Button variant="secondary" disabled={busy || !dirty} onClick={() => onAct(null)}>
            Lưu
          </Button>
        </div>
      </div>
    </div>
  );
}
