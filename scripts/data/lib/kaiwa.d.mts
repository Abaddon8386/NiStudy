import type { ReadingFile } from './reading.mjs';
export type KaiwaRow = {
  id: string;
  level: string;
  sort: number;
  title: string;
  title_ja: string;
  title_ruby: string;
  scene_vi: string;
  role_vi: string;
  speakers: unknown[];
  turns: unknown[];
  published: boolean;
};
export function loadKaiwaFiles(dir: string): ReadingFile[];
export function validateKaiwaScript(p: unknown, dirLevel: string | undefined, file: string | undefined, kanjiLevels: Map<string, string>): string[];
export function validateKaiwaSet(files: ReadingFile[], kanjiLevels: Map<string, string>): string[];
export function buildKaiwa(files: ReadingFile[], includeDrafts: boolean): KaiwaRow[];
