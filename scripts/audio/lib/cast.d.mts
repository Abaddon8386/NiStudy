export interface CastConfig {
  voices: Record<string, { speaker: number; credit: string; gender: 'f' | 'm' }>;
  casts: Record<string, { label: string; hint: string; f: string[]; m: string[]; rotateF: boolean | number }>;
  defaultCast: string;
  sampleText: string;
  genderByName: Record<string, 'f' | 'm'>;
  genderHints: { pattern: string; gender: 'f' | 'm' }[];
}
export interface Speaker { id: string; name: string; name_vi?: string }
export interface Line { n: number; speaker: string; text: string }
export function inferGender(speaker: Speaker, config: CastConfig): 'f' | 'm' | null;
export function resolveGenders(speakers: Speaker[], config: CastConfig): ('f' | 'm')[];
export function assignVoices(speakers: Speaker[], castKey: string, config: CastConfig, lessonIndex?: number): Record<string, string>;
export function clipText(ja: string, ruby?: string): string;
export function listeningLines(lesson: { paragraphs: { speaker?: string; ja: string; ruby?: string }[][] }): Line[];
export function kaiwaLines(script: { turns: unknown[] }): Line[];
export function clipHash(engine: string, speakerId: number | string, text: string): string;
export function textsSignature(texts: string[]): string;
