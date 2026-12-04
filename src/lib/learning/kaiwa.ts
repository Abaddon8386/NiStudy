import { createClient } from "@/lib/supabase/client";

export type KaiwaLevel = "N5" | "N4";

/** Người trong kịch bản: `p` là người kia, `u` là người học (đặc tả G mục 1). */
export interface KaiwaSpeaker {
  id: string;
  name: string;
  name_vi: string;
}

export interface KaiwaOption {
  ja: string;
  /** Dạng `漢字[かな]` (ADR-0009). */
  ruby: string;
  vi: string;
  correct: boolean;
  feedback_vi: string;
}

export interface KaiwaLineTurn {
  speaker: "p";
  ja: string;
  ruby: string;
  vi: string;
}
export interface KaiwaChoiceTurn {
  speaker: "u";
  options: KaiwaOption[];
}
export type KaiwaTurn = KaiwaLineTurn | KaiwaChoiceTurn;

export interface KaiwaListItem {
  id: string;
  level: KaiwaLevel;
  sort: number;
  title: string;
  titleJa: string;
  titleRuby: string;
  sceneVi: string;
  roleVi: string;
}

export interface KaiwaScript extends KaiwaListItem {
  speakers: KaiwaSpeaker[];
  turns: KaiwaTurn[];
}

interface ListRow {
  id: string;
  level: KaiwaLevel;
  sort: number;
  title: string;
  title_ja: string;
  title_ruby: string;
  scene_vi: string;
  role_vi: string;
}
interface DetailRow extends ListRow {
  speakers: KaiwaSpeaker[] | null;
  turns: KaiwaTurn[] | null;
}

const LIST_COLUMNS = "id,level,sort,title,title_ja,title_ruby,scene_vi,role_vi";
const DETAIL_COLUMNS = `${LIST_COLUMNS},speakers,turns`;

const toListItem = (r: ListRow): KaiwaListItem => ({
  id: r.id,
  level: r.level,
  sort: r.sort,
  title: r.title,
  titleJa: r.title_ja,
  titleRuby: r.title_ruby,
  sceneVi: r.scene_vi,
  roleVi: r.role_vi,
});

/** Kịch bản đã published (RLS chỉ trả bản published), theo level rồi sort. Lỗi: ném Error. */
export async function listKaiwa(level?: KaiwaLevel): Promise<KaiwaListItem[]> {
  let q = createClient().from("kaiwa_scripts").select(LIST_COLUMNS);
  if (level) q = q.eq("level", level);
  const { data, error } = await q.order("level").order("sort").order("id");
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as ListRow[]).map(toListItem);
}

/** Một kịch bản đầy đủ; null nếu không có hoặc chưa published. */
export async function getKaiwa(id: string): Promise<KaiwaScript | null> {
  const { data, error } = await createClient().from("kaiwa_scripts").select(DETAIL_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const r = data as unknown as DetailRow;
  return { ...toListItem(r), speakers: r.speakers ?? [], turns: r.turns ?? [] };
}

/** Thứ tự hiển thị các phương án của lượt `turnIndex`: hoán vị ổn định theo (id, lượt), hàm thuần. */
export function optionOrder(scriptId: string, turnIndex: number, count: number): number[] {
  // FNV-1a lấy hạt giống, mulberry32 làm bộ sinh số giả ngẫu nhiên.
  let h = 2166136261;
  for (const ch of `${scriptId}#${turnIndex}`) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 16777619);
  }
  let s = h >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Số lượt của người học (turn `u`). */
export function choiceTurnCount(turns: KaiwaTurn[]): number {
  return turns.filter((t) => t.speaker === "u").length;
}

export interface KaiwaDoneEntry {
  /** Số lượt chọn đúng ngay lần đầu ở lần hoàn thành tốt nhất. */
  score: number;
  total: number;
}
export type KaiwaDone = Record<string, KaiwaDoneEntry>;

/** Tiền tố khóa tiến độ kaiwa (gắn userId); clearLocalData xóa theo tiền tố khi đăng xuất / xóa tài khoản. */
export const KAIWA_DONE_PREFIX = "nihongo:kaiwa-done:";

const doneKey = (userId: string) => `${KAIWA_DONE_PREFIX}${userId}`;

/** Đọc tiến độ hoàn thành cục bộ của người dùng; lỗi hoặc dữ liệu hỏng thì trả rỗng. */
export function readKaiwaDone(userId: string): KaiwaDone {
  try {
    const raw = localStorage.getItem(doneKey(userId));
    const v: unknown = raw ? JSON.parse(raw) : null;
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const out: KaiwaDone = {};
    for (const [id, e] of Object.entries(v as Record<string, unknown>)) {
      const x = e as Partial<KaiwaDoneEntry> | null;
      if (x && typeof x.score === "number" && typeof x.total === "number") out[id] = { score: x.score, total: x.total };
    }
    return out;
  } catch {
    return {};
  }
}

/** Ghi hoàn thành, giữ điểm tốt nhất; trả true nếu ghi được. */
export function saveKaiwaDone(userId: string, scriptId: string, entry: KaiwaDoneEntry): boolean {
  try {
    const all = readKaiwaDone(userId);
    const prev = all[scriptId];
    all[scriptId] = prev && prev.score > entry.score ? { score: prev.score, total: entry.total } : entry;
    localStorage.setItem(doneKey(userId), JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}

/** Id người dùng hiện tại, hoặc null khi chưa đăng nhập hoặc lỗi. */
export async function currentKaiwaUser(): Promise<string | null> {
  try {
    return (await createClient().auth.getSession()).data.session?.user.id ?? null;
  } catch {
    return null;
  }
}
