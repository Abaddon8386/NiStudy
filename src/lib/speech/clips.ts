"use client";

import { useEffect, useMemo, useState } from "react";
import cast from "./voicevox-cast.json";
import { textsSignature } from "./clip-text";
import { useVoiceCast } from "./hooks";

/** Gốc đường dẫn file âm thanh dựng sẵn (cùng origin, không precache: xem src/app/serwist/[path]/route.ts). */
export const CLIP_BASE = "/audio/vv";

export type CastKey = "a" | "b" | "c";
export type VoiceKey = keyof typeof cast.voices;

interface ManifestCast {
  /** speakerId -> khóa giọng. */
  v: Record<string, string>;
  n: number;
  /** Chữ ký văn bản các câu lúc dựng. */
  sig: string;
  /** Thời lượng từng câu (ms). */
  ms: number[];
}
export interface ClipManifest {
  version: number;
  items: Record<string, Partial<Record<CastKey, ManifestCast>>>;
}

export const CAST_KEYS = Object.keys(cast.casts) as CastKey[];

/** Tên giọng đã sắp theo dàn để hiện ở Cài đặt (theo `show` trong cấu hình). */
export function castShowcase(key: CastKey): { key: VoiceKey; credit: string; romaji: string }[] {
  return (cast.casts[key].show as VoiceKey[]).map((k) => ({ key: k, credit: cast.voices[k].credit, romaji: cast.voices[k].romaji }));
}
export const castInfo = (key: CastKey) => cast.casts[key];
export const sampleUrl = (voice: VoiceKey) => `${CLIP_BASE}/sample/${voice}.mp3`;
export const creditLabel = (voice: VoiceKey) => `VOICEVOX:${cast.voices[voice].credit}`;

export const clipUrl = (castKey: CastKey, itemId: string, n: number) =>
  `${CLIP_BASE}/${castKey}/${encodeURIComponent(itemId)}/${n}.mp3`;

/** Bộ clip của một bài trong một dàn: khớp văn bản hiện tại. */
export interface ClipSet {
  cast: CastKey;
  /** Đường dẫn file của câu thứ n. */
  url: (n: number) => string;
  /** Khóa giọng của người nói (id trong `speakers`); id lạ dùng người đầu. */
  voiceOf: (speakerId: string | undefined) => VoiceKey | undefined;
  /** Credit đã gồm "VOICEVOX:", không trùng, theo thứ tự người nói. */
  credits: string[];
}

/** Chọn bộ clip còn khớp: dàn có trong manifest, đúng số câu và chữ ký văn bản; ngược lại null (rơi về giọng máy). */
export function pickClipSet(
  manifest: ClipManifest | null,
  castKey: CastKey,
  itemId: string,
  texts: string[],
  speakerIds: string[],
): ClipSet | null {
  const e = manifest?.items?.[itemId]?.[castKey];
  if (!e || e.n !== texts.length || e.sig !== textsSignature(texts)) return null;
  const first = speakerIds[0];
  const voiceOf = (id: string | undefined) => (e.v[id ?? ""] ?? (first ? e.v[first] : undefined)) as VoiceKey | undefined;
  const credits: string[] = [];
  for (const id of speakerIds) {
    const k = e.v[id] as VoiceKey | undefined;
    if (k && cast.voices[k] && !credits.includes(creditLabel(k))) credits.push(creditLabel(k));
  }
  return { cast: castKey, url: (n) => clipUrl(castKey, itemId, n), voiceOf, credits };
}

let manifestPromise: Promise<ClipManifest | null> | null = null;
let failedAt = 0;

/** Tải manifest một lần (dùng chung); lỗi/không có (offline) thì null và thử lại sau 30 giây. */
export function loadClipManifest(): Promise<ClipManifest | null> {
  if (manifestPromise && (failedAt === 0 || Date.now() - failedAt < 30_000)) return manifestPromise;
  failedAt = 0;
  manifestPromise = fetch(`${CLIP_BASE}/manifest.json`)
    .then((r) => (r.ok ? (r.json() as Promise<ClipManifest>) : null))
    .then((m) => {
      if (!m) failedAt = Date.now();
      return m && typeof m === "object" && m.items ? m : null;
    })
    .catch(() => {
      failedAt = Date.now();
      return null;
    });
  return manifestPromise;
}

/** CHỈ CHO TEST. */
export function resetClipManifestForTest() {
  manifestPromise = null;
  failedAt = 0;
}

/**
 * Bộ clip VOICEVOX của một bài theo dàn giọng đã chọn ở Cài đặt. `set` là null khi: chọn "Giọng của máy", manifest chưa tải
 * hay không có, bài chưa dựng, hoặc văn bản đã đổi từ lúc dựng. Khi đó nơi dùng phát bằng Web Speech như trước.
 */
export function useClipSet(itemId: string, texts: string[], speakerIds: string[]): { set: ClipSet | null; cast: "a" | "b" | "c" | "device" } {
  const [choice] = useVoiceCast();
  const [manifest, setManifest] = useState<ClipManifest | null>(null);
  useEffect(() => {
    if (choice === "device") return;
    let live = true;
    void loadClipManifest().then((m) => {
      if (live) setManifest(m);
    });
    return () => {
      live = false;
    };
  }, [choice]);
  const key = texts.join("\n");
  const ids = speakerIds.join(" ");
  const set = useMemo(
    () => (choice === "device" ? null : pickClipSet(manifest, choice, itemId, key ? key.split("\n") : [], ids ? ids.split(" ") : [])),
    [choice, manifest, itemId, key, ids],
  );
  return { set, cast: choice };
}
