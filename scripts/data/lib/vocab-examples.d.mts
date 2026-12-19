export type VocabExampleRow = Record<string, string>;
export type VocabExampleFile = { file: string; level: string; rows: VocabExampleRow[]; header?: string[]; error?: string };
export type VocabRef = { card_id: string; level: string; word: string; reading: string };
export const HEADER: string[];
export function loadVocabExampleFiles(dir: string): VocabExampleFile[];
export function containsTarget(plain: string, word: string, reading: string): boolean;
export function validateVocabExample(row: VocabExampleRow, vocab: Omit<VocabRef, 'card_id'>, kanjiLevels: Map<string, string>): string[];
export function validateVocabExampleSet(files: VocabExampleFile[], vocabList: VocabRef[], kanjiLevels: Map<string, string>): string[];
export function buildVocabExampleMap(files: VocabExampleFile[], includeDrafts: boolean): Map<string, { ja: string; vi: string }>;
