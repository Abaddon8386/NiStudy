// Khai báo kiểu tối thiểu cho review.mjs (trang duyệt nội dung chỉ có ở dev).
export type ReviewKind = 'kanji' | 'vocab' | 'grammar' | 'reading' | 'listening' | 'kaiwa';
export const KINDS: readonly ReviewKind[];
export const STATUSES: readonly string[];
export const MAX_TEXT: number;
export type ReviewItem = {
  kind: ReviewKind;
  id: string;
  level: string;
  status: string;
  /** Chỉ CSV: nguyên dòng. */
  fields?: Record<string, string>;
  /** Chỉ JSON. */
  order?: number;
  file?: string;
  note?: string;
  data?: Record<string, unknown>;
};
export type ReviewPatch = { trang_thai?: string; meaning_vi?: string; han_viet_main?: string; ghi_chu?: string };
export class ReviewError extends Error {
  code: 'bad-input' | 'not-found' | 'conflict';
}
export function formatDateVi(d?: Date): string;
export function approvedNote(note: string, today: string): string;
export function listItems(root: string, kind: ReviewKind): ReviewItem[];
export function countItems(root: string): Record<ReviewKind, { total: number; approved: number }>;
export function updateItem(root: string, kind: ReviewKind, id: string, patch: ReviewPatch, today?: string): ReviewItem;
