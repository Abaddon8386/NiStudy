// Dò furigana có thể sai trong data/vi. Dùng: node scripts/data/ruby-audit.mjs --raw <thư mục raw> [--out <file.md>]
// Không nằm trong data:check (CI không có JMdict thô). Không sửa dữ liệu.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { parseKanjidic } from './lib/xml.mjs';
import { readCsvObjects } from './lib/csv.mjs';
import { addPair, buildDictionary, buildKanjiMap, buildTable, checkRuby, collectRubyStrings, collectVocabExampleRuby, parseJmdictLean } from './lib/ruby-audit.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const arg = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const rawDir = arg('--raw');
if (!rawDir) { console.error('Thiếu --raw <thư mục chứa jmdict/ và kanjidic2/>'); process.exit(1); }
const out = arg('--out') ?? join(homedir(), '.local', 'share', 'nihongo-data', 'out', 'ruby-audit.md');

const dict = buildDictionary(parseJmdictLean(readFileSync(join(rawDir, 'jmdict', 'JMdict_e.xml'), 'utf8')));
for (const r of readCsvObjects(join(root, 'data', 'vi', 'vocab.csv'))) if (r.word && r.reading) addPair(dict, r.word.normalize('NFC'), r.reading.normalize('NFC'));
const kanji = buildKanjiMap(parseKanjidic(join(rawDir, 'kanjidic2', 'kanjidic2.xml'), null).map);
const ctx = { dict, kanji, table: buildTable() };

const files = [];
for (const area of ['reading', 'listening', 'kaiwa', 'grammar']) {
  const base = join(root, 'data', 'vi', area);
  if (!existsSync(base)) continue;
  for (const lv of readdirSync(base).sort()) {
    const d = join(base, lv);
    if (!statSync(d).isDirectory()) continue;
    for (const f of readdirSync(d).filter((x) => x.endsWith('.json')).sort()) files.push({ rel: `${area}/${lv}/${f}`, full: join(d, f) });
  }
}

const csvItems = collectVocabExampleRuby(join(root, 'data', 'vi', 'vocab-examples'));
const csvFiles = new Set(csvItems.map((x) => x.file)).size;
const groups = new Map(); // key -> { status, base, rt, valid, reason, count, locs[] }
let strings = 0, total = 0;
const occ = { ok: 0, A: 0, B: 0, C: 0 };
const scan = (rel, path, text) => {
  strings++;
  for (const r of checkRuby(text.normalize('NFC'), ctx)) {
    total += r.segs;
    occ[r.status] += r.segs;
    if (r.status === 'ok') continue;
    const key = `${r.status}|${r.base}|${r.rt}|${r.after.slice(0, 2)}`;
    if (!groups.has(key)) groups.set(key, { ...r, count: 0, locs: [] });
    const g = groups.get(key);
    g.count++;
    g.locs.push({ file: rel, path, text });
  }
};
for (const f of files) {
  const data = JSON.parse(readFileSync(f.full, 'utf8').replace(/^﻿/, ''));
  for (const { path, text } of collectRubyStrings(data)) scan(f.rel, path, text);
}
for (const c of csvItems) scan(`${c.file}:${c.line}`, c.path, c.text);

const by = (s) => [...groups.values()].filter((g) => g.status === s).sort((a, b) => b.count - a.count || a.base.localeCompare(b.base));
const L = [];
const section = (title, list, limit) => {
  L.push(`## ${title} (${list.length} nhóm)`, '');
  for (const g of list) {
    L.push(`- **${g.base}[${g.rt}]**${g.after ? ` + ${g.after}…` : ''} ×${g.count}; hợp lệ tìm được: ${g.valid.slice(0, 12).join(', ') || '(không)'}${g.reason ? ` (${g.reason})` : ''}`);
    for (const l of g.locs.slice(0, limit)) L.push(`  - ${l.file} :: ${l.path} :: ${l.text}`);
    if (g.locs.length > limit) L.push(`  - … và ${g.locs.length - limit} chỗ nữa`);
  }
  L.push('');
};
L.push('# Dò furigana (ruby-audit)', '', `File JSON: ${files.length}; file CSV ví dụ: ${csvFiles}; chuỗi ruby: ${strings}; cụm kiểm: ${total}; ok ${occ.ok}; A ${occ.A}; B ${occ.B}; C ${occ.C} (số lần xuất hiện).`, '');
section('A: gần chắc sai', by('A'), 99);
section('B: số đếm / cần người xem', by('B'), 3);
section('C: không tra được', by('C'), 2);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, L.join('\n'));
console.log(`Báo cáo: ${out}\nchuỗi ruby ${strings}; cụm ${total}; ok ${occ.ok}; A ${occ.A} (${by('A').length} nhóm); B ${occ.B} (${by('B').length} nhóm); C ${occ.C} (${by('C').length} nhóm)`);
