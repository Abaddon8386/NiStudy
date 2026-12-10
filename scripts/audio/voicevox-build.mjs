// Dựng sẵn âm thanh bài Nghe và Kaiwa bằng engine VOICEVOX chạy trên máy (không chạy trong CI).
// Cách chạy: xem scripts/audio/README.md. Lệnh: `pnpm audio:build [--cast a,b] [--only <id>] [--dry]`.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { assignVoices, clipHash, kaiwaLines, listeningLines, textsSignature } from './lib/cast.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const CONFIG = JSON.parse(readFileSync(join(ROOT, 'src/lib/speech/voicevox-cast.json'), 'utf8'));
const OUT = join(ROOT, 'public/audio/vv');
const STATE = join(ROOT, 'scripts/audio/vv-state.json');
const ENGINE_URL = process.env.VOICEVOX_URL ?? 'http://127.0.0.1:50021';
const MAX_BYTES = 30 * 1024 * 1024;

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? null : (args[i + 1] ?? '');
};
const casts = (opt('cast') ?? Object.keys(CONFIG.casts).join(',')).split(',').filter(Boolean);
const only = opt('only');
const dry = args.includes('--dry');

function loadJson(dir) {
  const out = [];
  for (const lv of readdirSync(dir).sort()) {
    for (const f of readdirSync(join(dir, lv)).filter((x) => x.endsWith('.json')).sort()) {
      out.push(JSON.parse(readFileSync(join(dir, lv, f), 'utf8').replace(/^﻿/, '')));
    }
  }
  return out.sort((a, b) => (a.level === b.level ? a.order - b.order : a.level < b.level ? 1 : -1));
}

// Danh sách bài: id của app (cột reading_passages.id / kaiwa_scripts.id) = trường `id` trong file nguồn.
const lessons = [
  ...loadJson(join(ROOT, 'data/vi/listening')).map((d, i) => ({ id: d.id, kind: 'nghe', speakers: d.speakers, lines: listeningLines(d), index: i })),
  ...loadJson(join(ROOT, 'data/vi/kaiwa')).map((d, i) => ({ id: d.id, kind: 'kaiwa', speakers: d.speakers, lines: kaiwaLines(d), index: i })),
].filter((l) => !only || l.id === only);

async function engineVersion() {
  const r = await fetch(`${ENGINE_URL}/version`);
  if (!r.ok) throw new Error(`Engine trả ${r.status}`);
  return (await r.json()).toString();
}

async function synth(speaker, text) {
  const q = await fetch(`${ENGINE_URL}/audio_query?speaker=${speaker}&text=${encodeURIComponent(text)}`, { method: 'POST' });
  if (!q.ok) throw new Error(`audio_query ${q.status}: ${text}`);
  const query = await q.json();
  query.outputSamplingRate = 24000;
  query.outputStereo = false;
  const s = await fetch(`${ENGINE_URL}/synthesis?speaker=${speaker}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(query),
  });
  if (!s.ok) throw new Error(`synthesis ${s.status}: ${text}`);
  return Buffer.from(await s.arrayBuffer());
}

/** WAV (PCM 16 bit mono) -> MP3 mono 24 kHz 32 kbps qua ffmpeg (đọc từ stdin, không ghi WAV ra đĩa). Trả số mili giây. */
function toMp3(wav, file) {
  mkdirSync(dirname(file), { recursive: true });
  const r = spawnSync(
    'ffmpeg',
    ['-v', 'error', '-y', '-i', 'pipe:0', '-ac', '1', '-ar', '24000', '-codec:a', 'libmp3lame', '-b:a', '32k', '-map_metadata', '-1', file],
    { input: wav, maxBuffer: 64 * 1024 * 1024 },
  );
  if (r.status !== 0) throw new Error(`ffmpeg lỗi: ${r.stderr?.toString()}`);
  return Math.round(((wav.length - 44) / 2 / 24000) * 1000);
}

function dirSize(dir) {
  let n = 0;
  if (!existsSync(dir)) return 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    n += e.isDirectory() ? dirSize(p) : statSync(p).size;
  }
  return n;
}

const engine = await engineVersion();
const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : { clips: {} };
const manifest = existsSync(join(OUT, 'manifest.json')) ? JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8')) : { version: 1, items: {} };
manifest.engine = engine;
manifest.items ??= {};

let built = 0;
let kept = 0;
const wanted = new Set();

// Câu mẫu của nút "Nghe thử" ở Cài đặt: mỗi giọng một file.
const jobs = [];
for (const [key, v] of Object.entries(CONFIG.voices)) {
  jobs.push({ key: `sample/${key}`, rel: `sample/${key}.mp3`, speaker: v.speaker, text: CONFIG.sampleText.replace(/\s+/gu, '') });
}
for (const castKey of casts) {
  for (const l of lessons) {
    const voices = assignVoices(l.speakers, castKey, CONFIG, l.index);
    const item = (manifest.items[l.id] ??= {});
    const ms = [];
    l.lines.forEach((ln) => {
      const voiceKey = voices[ln.speaker] ?? voices[l.speakers[0].id];
      jobs.push({ key: `${castKey}/${l.id}/${ln.n}`, rel: `${castKey}/${l.id}/${ln.n}.mp3`, speaker: CONFIG.voices[voiceKey].speaker, text: ln.text, castKey, lesson: l, ln });
    });
    item[castKey] = { v: voices, n: l.lines.length, sig: textsSignature(l.lines.map((x) => x.text)), ms };
  }
}

for (const j of jobs) {
  wanted.add(j.rel);
  const file = join(OUT, j.rel);
  const hash = clipHash(engine, j.speaker, j.text);
  let ms = state.clips[j.key]?.ms;
  if (existsSync(file) && state.clips[j.key]?.hash === hash && ms) {
    kept++;
  } else if (dry) {
    built++;
    ms = 0;
  } else {
    ms = toMp3(await synth(j.speaker, j.text), file);
    state.clips[j.key] = { hash, ms };
    built++;
    if (built % 50 === 0) {
      console.log(`... đã dựng ${built}`);
      writeFileSync(STATE, JSON.stringify(state));
    }
  }
  if (j.lesson) manifest.items[j.lesson.id][j.castKey].ms[j.ln.n] = ms;
}

// Gỡ file/trạng thái không còn trong kế hoạch (chỉ khi chạy đủ, không lọc --only/--cast).
if (!only && casts.length === Object.keys(CONFIG.casts).length && !dry) {
  const rm = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      const rel = p.slice(OUT.length + 1).replaceAll('\\', '/');
      if (e.isDirectory()) {
        rm(p);
        if (readdirSync(p).length === 0) rmSync(p, { recursive: true });
      } else if (e.name.endsWith('.mp3') && !wanted.has(rel)) rmSync(p);
    }
  };
  if (existsSync(OUT)) rm(OUT);
  for (const k of Object.keys(state.clips)) if (!wanted.has(`${k}.mp3`)) delete state.clips[k];
  const ids = new Set(lessons.map((l) => l.id));
  for (const id of Object.keys(manifest.items)) if (!ids.has(id)) delete manifest.items[id];
}

if (!dry) {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(STATE, JSON.stringify(state));
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest));
}
const bytes = dirSize(OUT);
console.log(`Engine ${engine}: dựng ${built}, giữ ${kept}. Tổng dung lượng ${(bytes / 1048576).toFixed(2)} MB (giới hạn ${MAX_BYTES / 1048576} MB).`);
if (bytes > MAX_BYTES) {
  console.error('VƯỢT giới hạn dung lượng: dừng, báo người duyệt (đừng hạ chất lượng dưới 24 kbps).');
  process.exit(2);
}
