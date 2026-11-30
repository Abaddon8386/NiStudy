// Khai báo kiểu tối thiểu để test TypeScript import được reading.mjs.
export type ReadingFile = { file: string; dirLevel: string; data: unknown; error?: string };
export function loadReadingFiles(dir: string): ReadingFile[];
export function loadKanjiLevels(csvPath: string): Map<string, string>;
export function disallowedKanji(text: string, level: string, kanjiLevels: Map<string, string>): string[];
export function validateReadingPassage(p: unknown, dirLevel: string | undefined, file: string | undefined, kanjiLevels: Map<string, string>, mode?: unknown): string[];
export function validateReadingSet(files: ReadingFile[], kanjiLevels: Map<string, string>, mode?: unknown): string[];
export function buildReading(files: ReadingFile[], includeDrafts: boolean): ReadingRow[];
export type ReadingRow = {
  id: string;
  level: string;
  sort: number;
  title: string;
  title_ja: string;
  title_ruby: string;
  topic: string;
  kind: 'reading' | 'listening';
  scene_vi: string | null;
  speakers: unknown[];
  paragraphs: unknown[];
  glossary: unknown[];
  questions: unknown[];
  published: boolean;
};
