/** Một thẻ published (từ bảng `cards`). `level` null với kana. */
export interface CardRef {
  id: string;
  kind: string;
  level: string | null;
}

/** Trạng thái FSRS tối thiểu của một thẻ người học đã ôn (từ `card_states`). */
export interface StateRef {
  card_id: string;
  state: number;
  scheduled_days: number;
}

export type ReadinessKind = "kanji" | "vocab" | "grammar";
export type ReadinessLevel = "N5" | "N4";

/** "Nhớ chắc": đang ở trạng thái Review (2) và khoảng ôn kế tiếp từ 21 ngày trở lên. */
export const SOLID_MIN_DAYS = 21;
export const isSolid = (s: Pick<StateRef, "state" | "scheduled_days">): boolean =>
  s.state === 2 && s.scheduled_days >= SOLID_MIN_DAYS;

export interface KindProgress {
  kind: ReadinessKind | "kana";
  total: number;
  /** Đã học: có dòng `card_states`. */
  learned: number;
  /** Nhớ chắc (tập con của đã học). */
  solid: number;
}

export interface LevelReadiness {
  level: ReadinessLevel;
  kinds: KindProgress[];
  total: number;
  learned: number;
  solid: number;
  /** Mức sẵn sàng: % thẻ nhớ chắc trên tổng thẻ của cấp (kanji + từ vựng + ngữ pháp), làm tròn; 0 khi cấp chưa có thẻ. */
  pct: number;
}

export interface Readiness {
  levels: LevelReadiness[];
  /** Kana không gắn cấp (level null) nên tính riêng, không vào mức sẵn sàng. */
  kana: KindProgress;
}

const KINDS: readonly ReadinessKind[] = ["kanji", "vocab", "grammar"];
const LEVELS: readonly ReadinessLevel[] = ["N5", "N4"];

export const percent = (part: number, whole: number): number => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** Đếm tiến độ theo cấp và loại. Chỉ tính thẻ có trong `cards`; trạng thái của thẻ không còn published bị bỏ qua. */
export function buildReadiness(cards: readonly CardRef[], states: readonly StateRef[]): Readiness {
  const stateById = new Map(states.map((s) => [s.card_id, s]));
  const bump = (p: KindProgress, id: string) => {
    p.total += 1;
    const s = stateById.get(id);
    if (!s) return;
    p.learned += 1;
    if (isSolid(s)) p.solid += 1;
  };
  const kana: KindProgress = { kind: "kana", total: 0, learned: 0, solid: 0 };
  const table = new Map<string, KindProgress>();
  for (const level of LEVELS) for (const kind of KINDS) table.set(`${level}:${kind}`, { kind, total: 0, learned: 0, solid: 0 });

  for (const c of cards) {
    if (c.kind === "kana") {
      bump(kana, c.id);
      continue;
    }
    const p = table.get(`${c.level}:${c.kind}`);
    if (p) bump(p, c.id);
  }

  const levels = LEVELS.map((level): LevelReadiness => {
    const kinds = KINDS.map((k) => table.get(`${level}:${k}`)!);
    const total = kinds.reduce((a, k) => a + k.total, 0);
    const learned = kinds.reduce((a, k) => a + k.learned, 0);
    const solid = kinds.reduce((a, k) => a + k.solid, 0);
    return { level, kinds, total, learned, solid, pct: percent(solid, total) };
  });
  return { levels, kana };
}
