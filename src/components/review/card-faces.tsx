import Link from "next/link";
import type { Ref } from "react";
import { Cloze } from "@/components/grammar/cloze";
import { fillCloze, pickExercise } from "@/components/grammar/pick-exercise";
import { displayPattern } from "@/components/grammar/pattern-display";
import { formatKanjiReadings } from "@/lib/domain/kanji-reading";
import type { GrammarCardDetails as GrammarPoint, GrammarExercise } from "@/lib/domain/queue";
import type { KanaDetails, KanjiDetails, SessionCard, VocabDetails } from "@/lib/domain/queue";
import { hintsFor } from "@/lib/domain/hints";
import { buttonClasses } from "@/ui/button-styles";
import { BigKanji } from "@/ui/BigKanji";
import { Mark } from "@/ui/Mark";
import { rubyToReading } from "@/ui/ruby-parse";
import { Ruby } from "@/ui/Ruby";
import { SpeakButton } from "@/ui/SpeakButton";
import { CardHints } from "./card-hints";
import { Zone } from "./zone";

// Thẻ ngữ pháp (ADR-0009).
export function isGrammarCard(card: SessionCard): boolean {
  return card.card.kind === "grammar";
}

function grammarOf(card: SessionCard): GrammarPoint | null {
  if (!isGrammarCard(card) || !card.details) return null;
  const g = card.details as unknown as GrammarPoint;
  return {
    ...g,
    examples: g.examples ?? [],
    exercises: g.exercises ?? [],
    notes: g.notes ?? [],
    explanation: g.explanation ?? [],
  };
}

/** Câu bài tập của lượt ôn này: seed theo card_id và số lần ôn nên không đổi khi lật thẻ. */
export function exerciseFor(card: SessionCard, g: GrammarPoint): GrammarExercise | null {
  return pickExercise(card.card.id, card.state?.reps ?? 0, g.exercises);
}

export function mainText(card: SessionCard): string {
  const d = card.details;
  if (!d) return "?";
  if (isGrammarCard(card)) return (d as unknown as GrammarPoint).title;
  switch (card.card.kind) {
    case "kana":
      return (d as KanaDetails).kana;
    case "kanji":
      return (d as KanjiDetails).kanji;
    default:
      return (d as VocabDetails).word;
  }
}

function Big({ card, variant }: { card: SessionCard; variant: "front" | "back" }) {
  const kanji = card.card.kind === "kanji";
  // Mặt sau thẻ kanji: chữ "tự vẽ nét" sau khi lật (CSS trong review-v3.css, chỉ trang trí).
  return <BigKanji text={mainText(card)} variant={variant} kanji={kanji} draw={kanji && variant === "back"} />;
}

/** Mặt trước: chữ lớn giữa thẻ, nút "Lật thẻ" nằm ở đáy thẻ. */
export function CardFront({
  card,
  flipRef,
  onFlip,
  hintsShown = 0,
  onHint = () => {},
}: {
  card: SessionCard;
  flipRef: Ref<HTMLButtonElement>;
  onFlip: () => void;
  hintsShown?: number;
  onHint?: () => void;
}) {
  const g = grammarOf(card);
  return (
    <div className="flex flex-1 flex-col items-center text-center">
      <div className="flex w-full flex-1 items-center justify-center py-8">
        {g ? <GrammarPrompt card={card} g={g} /> : <Big card={card} variant="front" />}
      </div>
      <CardHints hints={hintsFor(card)} shown={hintsShown} onReveal={onHint} />
      <button ref={flipRef} type="button" onClick={onFlip} className={buttonClasses("primary", "lg", "w-full")}>
        Lật thẻ
        <kbd
          aria-hidden="true"
          className="hidden rounded-md bg-paper/20 px-1.5 font-sans text-[14px] font-medium [@media(hover:hover)_and_(pointer:fine)]:inline-flex"
        >
          Space
        </kbd>
      </button>
    </div>
  );
}

const exampleBox = "w-full rounded-2xl bg-sand p-4 text-left";

const patternChip =
  "font-kanji rounded-xl bg-teal px-3 py-1.5 text-[20px] leading-[1.4] font-semibold text-white [overflow-wrap:anywhere]";

/** Mặt trước thẻ ngữ pháp: thẻ mới có bài học ngắn rồi câu điền; thẻ đã học chỉ có câu điền và nghĩa Việt làm gợi ý. */
function GrammarPrompt({ card, g }: { card: SessionCard; g: GrammarPoint }) {
  const ex = exerciseFor(card, g);
  const example = g.examples[0];
  return (
    <div className="flex w-full flex-col items-center gap-4 text-center">
      {card.isNew ? (
        <div className="flex w-full flex-col items-center gap-2" data-testid="grammar-lesson">
          <p lang="ja" className="font-jp text-[28px] leading-[1.25] font-extrabold [overflow-wrap:anywhere]">
            {g.title}
          </p>
          <p lang="ja" className={patternChip}>
            {displayPattern(g.pattern)}
          </p>
          <p className="text-[18px] leading-[1.35] font-semibold">{displayPattern(g.meaning_vi)}</p>
          {example ? (
            <div className={exampleBox}>
              <p className="text-[20px] leading-[2.1]">
                <Ruby text={example.ruby || example.ja} />
              </p>
              <p className="text-base text-ink-2">{example.vi}</p>
            </div>
          ) : null}
        </div>
      ) : null}
      {ex ? (
        <div className="flex w-full flex-col items-center gap-2" data-testid="grammar-cloze">
          <p className="text-[14px] font-bold text-ink-2">{card.isNew ? "Thử điền vào chỗ trống" : "Điền vào chỗ trống"}</p>
          <p className="text-[26px] leading-[2] [overflow-wrap:anywhere]">
            <Cloze prompt={ex.prompt_ja} />
          </p>
          <p className="text-base text-ink-2">Gợi ý: {ex.vi}</p>
        </div>
      ) : !card.isNew ? (
        <div className="flex flex-col items-center gap-2">
          <p lang="ja" className="font-jp text-[28px] leading-[1.25] font-extrabold">
            {g.title}
          </p>
          <p className="text-base text-ink-2">Bạn còn nhớ mẫu câu này không?</p>
        </div>
      ) : null}
    </div>
  );
}

/** Mặt sau thẻ ngữ pháp: câu hoàn chỉnh (đáp án được bôi vàng), mẫu câu + nghĩa, tóm tắt cách dùng và liên kết tới bài. */
function GrammarBack({ card, g }: { card: SessionCard; g: GrammarPoint }) {
  const ex = exerciseFor(card, g);
  const example = g.examples[0];
  const spoken = ex ? fillCloze(ex.prompt_ja, ex.answer) : example ? rubyToReading(example.ruby || example.ja) : null;
  const usage = g.explanation[0]?.body;
  return (
    <div className="flex flex-1 flex-col justify-between gap-4 text-center">
      <div className="flex flex-col items-center gap-2">
        {ex ? (
          <div className="flex items-center justify-center gap-3">
            <p className="text-[26px] leading-[2] [overflow-wrap:anywhere]" data-testid="grammar-answer">
              <Cloze prompt={ex.prompt_ja} fill={ex.answer} />
            </p>
            {spoken ? <SpeakButton text={spoken} /> : null}
          </div>
        ) : example ? (
          <div className="flex items-center justify-center gap-3">
            <p className="text-[24px] leading-[2.1]">
              <Ruby text={example.ruby || example.ja} />
            </p>
            {spoken ? <SpeakButton text={spoken} label={example.ja} /> : null}
          </div>
        ) : null}
        {ex ? (
          <p className="text-base text-ink-2">{ex.vi}</p>
        ) : example ? (
          <p className="text-base text-ink-2">{example.vi}</p>
        ) : null}
      </div>
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-sand px-4 py-5">
        <p lang="ja" className={patternChip}>
          {displayPattern(g.pattern)}
        </p>
        <p className="text-[22px] leading-[1.3] font-bold lg:text-[26px]">{displayPattern(g.meaning_vi)}</p>
      </div>
      {usage ? (
        <Zone label="Cách dùng">
          <p className="line-clamp-4 text-base leading-[1.5]">{displayPattern(usage)}</p>
        </Zone>
      ) : null}
      <Link
        href={`/ngu-phap/${encodeURIComponent(g.point_id)}`}
        className="inline-flex min-h-11 items-center justify-center text-base font-bold underline underline-offset-4"
      >
        Xem bài
      </Link>
    </div>
  );
}

export function CardBack({ card, hintsUsed = 0 }: { card: SessionCard; hintsUsed?: number }) {
  const d = card.details;
  if (!d) return <div className="m-auto text-center">Không có dữ liệu cho thẻ này.</div>;
  if (hintsUsed > 0 && (card.card.kind === "vocab" || card.card.kind === "kanji")) {
    return (
      <>
        <p className="text-center text-[14px] text-ink-2" data-testid="hints-used">
          Đã xem {hintsUsed} gợi ý — cân nhắc chọn Khó nhớ.
        </p>
        <CardBackBody card={card} />
      </>
    );
  }
  return <CardBackBody card={card} />;
}

function CardBackBody({ card }: { card: SessionCard }) {
  const d = card.details;
  if (!d) return null;

  const g = grammarOf(card);
  if (g) return <GrammarBack card={card} g={g} />;

  if (card.card.kind === "kana") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
        <BigKanji text={(d as KanaDetails).kana} variant="front" />
        <p className="text-[56px] leading-[1.2] font-extrabold">
          <Mark>{(d as KanaDetails).romaji}</Mark>
        </p>
        <SpeakButton text={(d as KanaDetails).kana} />
      </div>
    );
  }

  if (card.card.kind === "vocab") {
    const v = d as VocabDetails;
    return (
      <div className="flex flex-1 flex-col justify-center gap-5 text-center">
        <div className="flex flex-col items-center gap-3 pt-2">
          <Big card={card} variant="back" />
          <div className="flex items-center justify-center gap-3">
            <p lang="ja" className="font-jp text-[28px] leading-[1.25] font-bold [overflow-wrap:anywhere] lg:text-[32px]">
              {v.reading}
            </p>
            <SpeakButton text={v.reading || v.word} label={v.reading || v.word} />
          </div>
        </div>
        <p className="rounded-2xl bg-sand px-4 py-5 text-[26px] leading-[1.3] font-extrabold lg:text-[32px]">
          {v.meaning_vi ?? "Đang bổ sung"}
        </p>
        {v.example_ja ? (
          <Zone label="Ví dụ" className="mt-auto">
            <div className="flex items-start justify-between gap-3">
              {v.example_ja.includes("[") ? (
                <Ruby text={v.example_ja} className="min-w-0 text-[20px] leading-snug" />
              ) : (
                <p lang="ja" className="font-jp min-w-0 text-[20px] leading-snug">
                  {v.example_ja}
                </p>
              )}
              <SpeakButton text={rubyToReading(v.example_ja)} />
            </div>
            {v.example_vi ? <p className="mt-1 text-base text-ink-2">{v.example_vi}</p> : null}
          </Zone>
        ) : null}
      </div>
    );
  }

  const k = d as KanjiDetails;
  const main = k.han_viet_main ? k.han_viet_main.toLocaleUpperCase("vi") : null;
  const others = (k.han_viet_other ?? []).map((o) => o.toLocaleUpperCase("vi"));
  const examples = k.examples ?? [];
  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="grid flex-1 content-center gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center">
        <div className="flex flex-col items-center justify-center gap-2 text-center">
          <Big card={card} variant="back" />
          {main ? (
            <p className="text-[40px] leading-[1.3] font-extrabold">
              <Mark>{main}</Mark>
            </p>
          ) : (
            <p className="text-[20px] leading-tight font-bold text-ink-2">Đang bổ sung</p>
          )}
          {others.length > 0 ? <p className="text-[14px] text-ink-2">Âm khác: {others.join(", ")}</p> : null}
        </div>
        <div className="flex flex-col gap-3 text-center lg:text-left">
          <p className="text-[24px] leading-[1.3] font-bold lg:text-[28px]">{k.meaning_vi ?? "Đang bổ sung"}</p>
          <div className="grid grid-cols-2 gap-3 text-left">
            <Zone label="Âm On">
              <span lang="ja" className="font-jp text-[24px] leading-snug">
                <Readings list={k.on_readings} />
              </span>
            </Zone>
            <Zone label="Âm Kun">
              <span lang="ja" className="font-jp text-[24px] leading-snug">
                <Readings list={k.kun_readings} />
              </span>
            </Zone>
          </div>
        </div>
      </div>
      <Zone label="Từ ví dụ" className="mt-auto">
        {examples.length === 0 ? (
          <p className="text-base text-ink-2">Chưa có từ ví dụ</p>
        ) : (
          <ul className="space-y-1">
            {examples.map((e) => (
              <li key={e.word} className="flex items-center justify-between gap-3 text-base">
                <span className="min-w-0">
                  <span lang="ja" className="font-jp text-[22px] font-medium">
                    {e.word}
                  </span>{" "}
                  <span lang="ja" className="font-jp text-ink-2">
                    {e.reading}
                  </span>
                  {e.meaning_vi ? <span> · {e.meaning_vi}</span> : null}
                </span>
                {e.reading ? <SpeakButton text={e.reading} /> : null}
              </li>
            ))}
          </ul>
        )}
      </Zone>
    </div>
  );
}

/** Âm đọc kanji gọn cho người học: bỏ gạch KANJIDIC, okurigana nhạt trong ngoặc, mỗi âm không gãy giữa chừng. */
function Readings({ list }: { list: string[] }) {
  const items = formatKanjiReadings(list);
  if (items.length === 0) return <>—</>;
  return (
    <>
      {items.map((r, i) => (
        <span key={r.text}>
          <span className="whitespace-nowrap">
            {r.stem}
            {r.okuri ? <span className="text-ink-2">({r.okuri})</span> : null}
          </span>
          {i < items.length - 1 ? "、" : null}
        </span>
      ))}
    </>
  );
}
