/**
 * Lộ trình theo bài: chia nội dung đã published của một cấp thành các bài theo đúng thứ tự hàng đợi
 * (`cards.sort_order`, rồi `id`) để tiến độ bài khớp việc học thật. Logic thuần, không gọi mạng.
 */
export type LessonLevel = "N5" | "N4";
export type LessonKind = "kanji" | "vocab" | "grammar";
export const LESSON_KINDS: readonly LessonKind[] = ["kanji", "vocab", "grammar"];
/** Số từ vựng mỗi bài (đích gần đúng; số bài = ceil(vocab / 30)). */
export const VOCAB_PER_LESSON = 30;

export interface LessonCardRef {
  id: string;
  kind: string;
  level: string | null;
  sort_order: number;
}

export interface Lesson {
  /** "n5-3". */
  id: string;
  level: LessonLevel;
  /** 1..N. */
  number: number;
  ids: Record<LessonKind, string[]>;
  total: number;
}

export const lessonId = (level: LessonLevel, number: number) => `${level.toLowerCase()}-${number}`;

/** "n5-3" → { level: "N5", number: 3 }; sai định dạng thì null. */
export function parseLessonId(s: string | null | undefined): { level: LessonLevel; number: number } | null {
  const m = /^(n5|n4)-([1-9]\d{0,2})$/.exec(s ?? "");
  return m ? { level: m[1].toUpperCase() as LessonLevel, number: Number(m[2]) } : null;
}

const byOrder = (a: LessonCardRef, b: LessonCardRef) => a.sort_order - b.sort_order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Chia cấp `level` thành bài. Không có thẻ kanji/vocab/grammar nào thì trả mảng rỗng. */
export function buildLessons(cards: readonly LessonCardRef[], level: LessonLevel): Lesson[] {
  const byKind: Record<LessonKind, string[]> = { kanji: [], vocab: [], grammar: [] };
  const seen = new Set<string>();
  for (const c of [...cards].filter((x) => x.level === level).sort(byOrder)) {
    if (!(LESSON_KINDS as readonly string[]).includes(c.kind) || seen.has(c.id)) continue;
    seen.add(c.id);
    byKind[c.kind as LessonKind].push(c.id);
  }
  if (seen.size === 0) return [];
  const n = Math.max(1, Math.ceil(byKind.vocab.length / VOCAB_PER_LESSON));
  const lessons: Lesson[] = Array.from({ length: n }, (_, i) => ({
    id: lessonId(level, i + 1),
    level,
    number: i + 1,
    ids: { kanji: [], vocab: [], grammar: [] },
    total: 0,
  }));
  for (const kind of LESSON_KINDS) {
    const list = byKind[kind];
    list.forEach((id, idx) => {
      const l = lessons[Math.floor((idx * n) / list.length)];
      l.ids[kind].push(id);
      l.total++;
    });
  }
  return lessons;
}

export const lessonCardIds = (l: Lesson): string[] => LESSON_KINDS.flatMap((k) => l.ids[k]);

export interface LessonProgress {
  done: number;
  total: number;
  /** 0..100, làm tròn. */
  pct: number;
  complete: boolean;
}

/** Tiến độ một bài: mục "đã học" là mục có hàng trong `card_states` của người dùng. */
export function lessonProgress(lesson: Lesson, learned: ReadonlySet<string>): LessonProgress {
  const done = lessonCardIds(lesson).filter((id) => learned.has(id)).length;
  const total = lesson.total;
  return { done, total, pct: total === 0 ? 0 : Math.round((done / total) * 100), complete: total > 0 && done >= total };
}

/** Bài đầu tiên chưa xong; null khi đã xong hết (hoặc không có bài). */
export function nextLesson(lessons: readonly Lesson[], learned: ReadonlySet<string>): Lesson | null {
  return lessons.find((l) => !lessonProgress(l, learned).complete) ?? null;
}

export type ContinueTarget =
  | { kind: "next"; level: LessonLevel; number: number; done: number; total: number; pct: number }
  | { kind: "finished"; level: LessonLevel };

/** Lối "Tiếp tục lộ trình" của trang chính: bài kế tiếp của cấp, hoặc "đã đi hết"; null khi cấp chưa có bài. */
export function continueTarget(cards: readonly LessonCardRef[], learned: ReadonlySet<string>, level: LessonLevel): ContinueTarget | null {
  const lessons = buildLessons(cards, level);
  if (lessons.length === 0) return null;
  const next = nextLesson(lessons, learned);
  if (!next) return { kind: "finished", level };
  const p = lessonProgress(next, learned);
  return { kind: "next", level, number: next.number, done: p.done, total: p.total, pct: p.pct };
}
