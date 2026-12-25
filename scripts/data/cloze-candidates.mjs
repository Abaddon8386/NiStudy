// Xuất danh sách cho người soạn bộ từ nhiễu của câu điền từ (data/vi/vocab-cloze).
// Dùng: pnpm data:cloze-candidates [-- --dir <thư mục build>] [--out <thư mục xuất>] [--count 15]
// Mặc định ghi ra ngoài repo: ~/.local/share/nihongo-data/out/cloze-candidates-<n5|n4>.csv
import { readFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeCsv } from './lib/csv.mjs';
import { loadKanjiLevels } from './lib/reading.mjs';
import { buildVocabExampleMap, loadVocabExampleFiles } from './lib/vocab-examples.mjs';
import { clozeCandidates, clozeOf } from './lib/vocab-cloze.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : def;
};
const buildDir = resolve(opt('--dir', join(root, 'data', 'build')));
const outDir = resolve(opt('--out', join(homedir(), '.local', 'share', 'nihongo-data', 'out')));
const count = Number(opt('--count', '15'));
mkdirSync(outDir, { recursive: true });

const load = (f) => JSON.parse(readFileSync(join(buildDir, f), 'utf8'));
const levelOf = new Map(load('cards.json').map((c) => [c.id, c.level]));
const examples = buildVocabExampleMap(loadVocabExampleFiles(join(root, 'data', 'vi', 'vocab-examples')), true);
const kanjiLevels = loadKanjiLevels(join(root, 'data', 'vi', 'kanji.csv'));
const vocab = load('vocab_details.json').map((v) => ({
  card_id: v.card_id,
  level: levelOf.get(v.card_id),
  word: v.word,
  reading: v.reading,
  meaning_vi: v.meaning_vi,
  example_ja: examples.get(v.card_id)?.ja ?? null,
  example_vi: examples.get(v.card_id)?.vi ?? '',
}));

const HEADER = ['card_id', 'level', 'cau_ruby', 'cau_duc_lo', 'ban_dich', 'tu_dung', 'nghia', 'ung_vien'];
for (const level of ['N5', 'N4']) {
  const pool = vocab.filter((v) => v.level === level);
  const rows = [];
  for (const v of pool) {
    const cz = clozeOf(v);
    if (!cz) continue;
    const cands = clozeCandidates(v, pool, kanjiLevels, count);
    rows.push({
      card_id: v.card_id,
      level,
      cau_ruby: v.example_ja,
      cau_duc_lo: cz.sentence,
      ban_dich: v.example_vi,
      tu_dung: v.word,
      nghia: v.meaning_vi,
      ung_vien: cands.map((c) => `${c.word} = ${c.meaning_vi}`).join(' | '),
    });
  }
  const file = join(outDir, `cloze-candidates-${level.toLowerCase()}.csv`);
  writeCsv(file, HEADER, rows);
  console.log(`${level}: ${rows.length}/${pool.length} từ có câu điền từ dùng được -> ${file}`);
}
