import { studyDate } from "@/lib/domain/study-day";
import { createClient } from "@/lib/supabase/client";
import { deviceTimeZone } from "./api";

export type ReadingLevel = "N5" | "N4";

/** Một câu trong bài đọc; `ruby` dạng `漢字[かな]` (ADR-0009). */
export interface ReadingSentence {
  ja: string;
  ruby: string;
  vi: string;
}

export interface ReadingGlossaryItem {
  word: string;
  reading: string;
  vi: string;
}

export interface ReadingQuestion {
  prompt_ja: string;
  prompt_ruby: string;
  prompt_vi: string;
  /** Chỉ kana/katakana/số, không cần ruby. */
  choices: string[];
  choices_vi: string[];
  answer: number;
  explain_vi: string;
}

/** Bài đọc trong danh sách (không kèm đoạn văn và câu hỏi). */
export interface ReadingListItem {
  id: string;
  level: ReadingLevel;
  sort: number;
  title: string;
  titleJa: string;
  titleRuby: string;
  topic: string;
}

export interface ReadingPassage extends ReadingListItem {
  paragraphs: ReadingSentence[][];
  glossary: ReadingGlossaryItem[];
  questions: ReadingQuestion[];
}

export interface ReadingResult {
  best: number;
  total: number;
  /** Ngày học (YYYY-MM-DD) của lượt gần nhất. */
  lastDate: string;
}

export interface ScoreResult {
  correct: number;
  total: number;
  /** Từng câu đúng/sai theo thứ tự câu hỏi; câu chưa chọn là false. */
  perQuestion: boolean[];
}

/** Chấm ở máy (hàm thuần). `answers[i]` là chỉ số đáp án đã chọn cho câu i, null/thiếu là chưa trả lời. */
export function scoreReading(questions: Pick<ReadingQuestion, "answer">[], answers: (number | null | undefined)[]): ScoreResult {
  const perQuestion = questions.map((q, i) => answers[i] === q.answer);
  return { correct: perQuestion.filter(Boolean).length, total: questions.length, perQuestion };
}

interface ListRow {
  id: string;
  level: ReadingLevel;
  sort: number;
  title: string;
  title_ja: string;
  title_ruby: string;
  topic: string;
}
interface DetailRow extends ListRow {
  paragraphs: ReadingSentence[][];
  glossary: ReadingGlossaryItem[];
  questions: ReadingQuestion[];
}

const LIST_COLUMNS = "id,level,sort,title,title_ja,title_ruby,topic";
const DETAIL_COLUMNS = `${LIST_COLUMNS},paragraphs,glossary,questions`;

const toListItem = (r: ListRow): ReadingListItem => ({
  id: r.id,
  level: r.level,
  sort: r.sort,
  title: r.title,
  titleJa: r.title_ja,
  titleRuby: r.title_ruby,
  topic: r.topic,
});

/** Bài đọc đã published (RLS chỉ trả bài published), theo level rồi sort. Lỗi: ném Error. */
export async function listReading(level?: ReadingLevel): Promise<ReadingListItem[]> {
  let q = createClient().from("reading_passages").select(LIST_COLUMNS);
  if (level) q = q.eq("level", level);
  const { data, error } = await q.order("level").order("sort").order("id");
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as ListRow[]).map(toListItem);
}

/** Một bài đầy đủ; null nếu không có hoặc chưa published. */
export async function getReading(id: string): Promise<ReadingPassage | null> {
  const { data, error } = await createClient().from("reading_passages").select(DETAIL_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const r = data as unknown as DetailRow;
  return { ...toListItem(r), paragraphs: r.paragraphs, glossary: r.glossary, questions: r.questions };
}

/** Điểm tốt nhất và ngày làm gần nhất của người dùng cho từng bài (RLS chỉ trả hàng của chính họ). */
export async function myReadingResults(): Promise<Map<string, ReadingResult>> {
  const { data, error } = await createClient().from("reading_attempts").select("passage_id,study_date,correct,total");
  if (error) throw new Error(error.message);
  const out = new Map<string, ReadingResult>();
  for (const r of (data ?? []) as { passage_id: string; study_date: string; correct: number; total: number }[]) {
    const prev = out.get(r.passage_id);
    out.set(r.passage_id, {
      best: Math.max(prev?.best ?? 0, r.correct),
      total: r.total,
      lastDate: prev && prev.lastDate > r.study_date ? prev.lastDate : r.study_date,
    });
  }
  return out;
}

export type SubmitReadingStatus = "accepted" | "duplicate";
export interface SubmitReadingResult {
  status: SubmitReadingStatus;
  correct: number;
  total: number;
}

/** Ngày học hiện tại theo múi giờ thiết bị (như trắc nghiệm). */
export function readingStudyDate(now: Date = new Date()): string {
  return studyDate(now, deviceTimeZone());
}

/** Gửi bài; máy chủ chấm lại. Ném lỗi khi thất bại để người dùng thử lại (idempotent theo ngày). */
export async function submitReading(passageId: string, studyDay: string, answers: number[]): Promise<SubmitReadingResult> {
  const { data, error } = await createClient().rpc("submit_reading", {
    p_passage_id: passageId,
    p_study_date: studyDay,
    p_answers: answers,
  });
  if (error) throw new Error(error.message);
  const r = data as { status?: unknown; correct?: unknown; total?: unknown } | null;
  if (!r || (r.status !== "accepted" && r.status !== "duplicate") || typeof r.correct !== "number" || typeof r.total !== "number") {
    throw new Error("bad-response");
  }
  return { status: r.status, correct: r.correct, total: r.total };
}
