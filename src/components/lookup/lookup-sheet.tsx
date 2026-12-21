"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useCurrentUserId } from "@/components/auth/current-user";
import { useSaved } from "@/components/saved/use-saved";
import { getLookupIndex } from "@/lib/lookup/load";
import { lookupRuby, type LookupIndex } from "@/lib/lookup/lookup";
import type { SavedInput } from "@/lib/saved";
import { Button } from "@/ui/Button";
import { isOutsideRect } from "@/ui/Dialog";
import { Ruby, type LookupTarget } from "@/ui/Ruby";
import { rubyToReading } from "@/ui/ruby-parse";
import { SpeakButton } from "@/ui/SpeakButton";

function SaveEntry({ input }: { input: SavedInput }) {
  const userId = useCurrentUserId();
  const { items, toggle } = useSaved(userId);
  if (!userId) return null;
  const saved = items.some((s) => s.id === input.id);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`${saved ? "Đã lưu" : "Lưu từ"}: ${input.text}`}
      data-testid="lookup-save"
      data-saved={saved}
      onClick={() => toggle(input)}
      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border-2 border-ink px-3 text-[14px] font-bold data-[saved=true]:bg-marker"
    >
      <span aria-hidden="true">{saved ? "★" : "☆"}</span>
      <span aria-hidden="true">{saved ? "Đã lưu" : "Lưu từ"}</span>
    </button>
  );
}

const Level = ({ level }: { level: string | null }) =>
  level ? <span className="rounded-full bg-sand px-2 py-0.5 text-[14px] font-bold">{level}</span> : null;

/** Bảng tra từ cho một cụm furigana: tấm đáy dưới 640px, hộp giữa màn hình từ 640px. Dữ liệu tải lần đầu khi mở. */
export function LookupSheet({ target, onClose }: { target: LookupTarget | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const lastEl = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const [index, setIndex] = useState<LookupIndex | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const open = target !== null;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (target) {
      lastEl.current = target.el;
      if (!d.open) d.showModal();
      titleRef.current?.focus();
    } else if (d.open) {
      d.close();
      const el = lastEl.current;
      lastEl.current = null;
      if (el?.isConnected) el.focus();
    }
  }, [target]);

  useEffect(() => {
    if (!open || index) return;
    let live = true;
    getLookupIndex().then((i) => {
      if (!live) return;
      if (i) setIndex(i);
      else setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [open, index, attempt]);

  const result = useMemo(() => (target && index ? lookupRuby(target.base, target.rt, index, target.trail) : null), [target, index]);
  const found = result !== null && (result.vocab !== null || result.related.length > 0 || result.kanji.length > 0);

  return (
    <dialog
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="lookup-sheet"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current && isOutsideRect(e.clientX, e.clientY, ref.current.getBoundingClientRect())) onClose();
      }}
      className="ui-sheet m-auto max-h-[85dvh] w-[calc(100%-32px)] max-w-[480px] overflow-y-auto rounded-[28px] border-2 border-ink bg-paper p-5 text-ink max-sm:mt-auto max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0"
    >
      {target ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <h2 id={titleId} ref={titleRef} tabIndex={-1} className="m-0 text-[14px] leading-[1.3] font-bold text-ink-2 outline-none">
              Tra từ
            </h2>
            <Button variant="secondary" onClick={onClose} className="shrink-0">
              Đóng
            </Button>
          </div>

          <div className="mt-2 flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p lang="ja" className="font-jp m-0 text-[32px] leading-[1.3] font-bold [overflow-wrap:anywhere]">
                {target.base}
              </p>
              <p lang="ja" className="font-jp m-0 text-[22px] leading-[1.4] text-ink-2">
                {target.rt}
              </p>
            </div>
            <SpeakButton text={target.rt} label={target.base} />
          </div>

          {failed && !index ? (
            <div role="alert" className="mt-4">
              <p className="m-0 text-base font-bold text-bad">Cần mạng để tra từ.</p>
              <Button
                variant="secondary"
                className="mt-3"
                onClick={() => {
                  setFailed(false);
                  setAttempt((a) => a + 1);
                }}
              >
                Thử lại
              </Button>
            </div>
          ) : !result ? (
            <p role="status" className="mt-4 text-base text-ink-2">
              Đang tra…
            </p>
          ) : !found ? (
            <p className="mt-4 text-base text-ink-2">Chưa có trong từ điển của NiStudy.</p>
          ) : (
            <div className="mt-4 flex flex-col gap-4">
              {result.vocab ? (
                <section aria-label="Từ vựng" className="flex items-start gap-3 rounded-[16px] bg-sand px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="m-0 flex flex-wrap items-center gap-2">
                      <span lang="ja" className="font-jp text-[22px] leading-[1.4] font-bold">
                        {result.vocab.word}
                      </span>
                      <span lang="ja" className="font-jp text-base text-ink-2">
                        {result.vocab.reading}
                      </span>
                      <Level level={result.vocab.level} />
                    </p>
                    <p className="m-0 text-base">{result.vocab.meaning}</p>
                    {result.vocab.example ? (
                      <div data-testid="lookup-example" className="mt-3 border-t-2 border-ink/15 pt-3">
                        <div className="flex items-start gap-2">
                          <span lang="ja" className="font-jp min-w-0 flex-1 text-[18px] leading-[1.9] [overflow-wrap:anywhere]">
                            <Ruby text={result.vocab.example.ja} />
                          </span>
                          <SpeakButton text={rubyToReading(result.vocab.example.ja)} label="câu ví dụ" />
                        </div>
                        {result.vocab.example.vi ? <p className="m-0 mt-1 text-[14px] leading-[1.5] text-ink-2">{result.vocab.example.vi}</p> : null}
                      </div>
                    ) : null}
                  </div>
                  <SaveEntry input={result.vocab.save} />
                </section>
              ) : null}
              {result.related.length > 0 ? (
                <section aria-label="Từ có chữ này">
                  <h3 className="m-0 mb-2 text-[14px] leading-[1.3] font-bold text-ink-2">Từ có chữ này</h3>
                  <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {result.related.map((v) => (
                      <li key={v.id} data-testid="lookup-related" className="flex items-start gap-3 rounded-[16px] bg-sand px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="m-0 flex flex-wrap items-center gap-2">
                            <span lang="ja" className="font-jp text-[22px] leading-[1.4] font-bold">
                              {v.word}
                            </span>
                            <span lang="ja" className="font-jp text-base text-ink-2">
                              {v.reading}
                            </span>
                            <Level level={v.level} />
                          </p>
                          <p className="m-0 text-base">{v.meaning}</p>
                        </div>
                        <SaveEntry input={v.save} />
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
              {result.kanji.length > 0 ? (
                <section aria-label="Kanji">
                  <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {result.kanji.map((k) => (
                      <li key={k.id} className="flex items-start gap-3 rounded-[16px] bg-sand px-4 py-3">
                        <span lang="ja" className="font-jp text-[32px] leading-[1.2] font-bold">
                          {k.char}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="m-0 flex flex-wrap items-center gap-2">
                            {k.hanViet ? <span className="text-base font-extrabold">{k.hanViet}</span> : null}
                            <Level level={k.level} />
                          </p>
                          <p className="m-0 text-base">{k.meaning}</p>
                          {k.readings ? (
                            <p lang="ja" className="font-jp m-0 text-[14px] leading-[1.5] text-ink-2">
                              {k.readings}
                            </p>
                          ) : null}
                        </div>
                        <SaveEntry input={k.save} />
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
          )}
        </>
      ) : null}
    </dialog>
  );
}

/** Gắn tra từ vào một trang: `onLookup` truyền cho <Ruby>, `sheet` đặt ở cuối trang. */
export function useWordLookup() {
  const [target, setTarget] = useState<LookupTarget | null>(null);
  const onLookup = useCallback((t: LookupTarget) => setTarget(t), []);
  const onClose = useCallback(() => setTarget(null), []);
  return { onLookup, sheet: <LookupSheet target={target} onClose={onClose} /> };
}
