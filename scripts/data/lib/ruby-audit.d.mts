// Khai báo kiểu tối thiểu để test TypeScript import được ruby-audit.mjs.
export type RubyCtx = { dict: Map<string, Set<string>>; kanji: Map<string, Set<string>>; table: Map<string, { readings: Set<string>; strict: boolean }> };
export type RubyFinding = { base: string; rt: string; after: string; segs: number; status: 'ok' | 'A' | 'B' | 'C'; valid: string[]; reason?: string };
export function tokenizeRuby(input: string): Array<{ text: string } | { base: string; rt: string }>;
export function variants(r: string): Set<string>;
export function addPair(dict: Map<string, Set<string>>, keb: string, reb: string): void;
export function buildTable(): RubyCtx["table"];
export function checkRuby(str: string, ctx: RubyCtx): RubyFinding[];
export function collectVocabExampleRuby(dir: string): Array<{ file: string; line: number; path: string; text: string }>;
