import type { ReadingFile, ReadingRow } from './reading.mjs';
export function loadListeningFiles(dir: string): ReadingFile[];
export function validateListeningPassage(p: unknown, dirLevel: string | undefined, file: string | undefined, kanjiLevels: Map<string, string>): string[];
export function validateListeningSet(files: ReadingFile[], kanjiLevels: Map<string, string>, readingIds?: Iterable<string>): string[];
export function buildListening(files: ReadingFile[], includeDrafts: boolean): ReadingRow[];
