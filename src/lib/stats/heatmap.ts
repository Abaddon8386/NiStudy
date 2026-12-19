export const GRID_WEEKS = 12;
export const WEEKDAY_NAMES = ["Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy", "Chủ nhật"] as const;

const DAY_MS = 86_400_000;
const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;

function toMs(ymd: string): number {
  const m = YMD.exec(ymd);
  if (!m) throw new Error(`bad-date:${ymd}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}
function fromMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Cộng `n` ngày (âm được) vào ngày `YYYY-MM-DD`, không phụ thuộc múi giờ. */
export const addDays = (ymd: string, n: number): string => fromMs(toMs(ymd) + n * DAY_MS);

/** 0 = Thứ hai … 6 = Chủ nhật. */
export function weekdayIndex(ymd: string): number {
  return (new Date(toMs(ymd)).getUTCDay() + 6) % 7;
}

/** Ngày đầu (Thứ hai) của cột đầu tiên trong lưới 12 tuần kết thúc ở tuần chứa `today`. Dùng làm mốc lọc `study_date >=`. */
export const gridStart = (today: string): string => addDays(today, -weekdayIndex(today) - (GRID_WEEKS - 1) * 7);

/** "2026-12-14" -> "14/12". */
export const formatDayMonth = (ymd: string): string => {
  const m = YMD.exec(ymd);
  return m ? `${m[3]}/${m[2]}` : ymd;
};

/** Mức đậm 0..4 theo số lượt trong ngày: 0 | 1–4 | 5–14 | 15–29 | 30+. */
export function heatLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count < 5) return 1;
  if (count < 15) return 2;
  if (count < 30) return 3;
  return 4;
}

export interface HeatCell {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  /** Ngày sau hôm nay (trong tuần hiện tại): ô trống. */
  future: boolean;
  label: string;
}

export interface HeatGrid {
  /** 12 cột (tuần cũ → mới), mỗi cột 7 ô Thứ hai → Chủ nhật. */
  weeks: HeatCell[][];
  total: number;
  activeDays: number;
}

/** Dựng lưới 12 tuần. `studyDates`: mỗi phần tử là `study_date` của một lượt ôn; ngày ngoài lưới hoặc sau hôm nay bị bỏ. */
export function buildHeatGrid(studyDates: readonly string[], today: string): HeatGrid {
  const start = gridStart(today);
  const counts = new Map<string, number>();
  for (const d of studyDates) counts.set(d, (counts.get(d) ?? 0) + 1);
  let total = 0;
  let activeDays = 0;
  const weeks: HeatCell[][] = [];
  for (let w = 0; w < GRID_WEEKS; w++) {
    const col: HeatCell[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, w * 7 + d);
      const future = date > today;
      const count = future ? 0 : (counts.get(date) ?? 0);
      total += count;
      if (count > 0) activeDays += 1;
      const name = `${WEEKDAY_NAMES[d]} ${formatDayMonth(date)}`;
      col.push({
        date,
        count,
        level: heatLevel(count),
        future,
        label: future ? `${name}: chưa tới` : `${name}: ${count} lượt`,
      });
    }
    weeks.push(col);
  }
  return { weeks, total, activeDays };
}
