// Xuất danh sách cho người soạn bộ từ nhiễu của câu điền từ (data/vi/vocab-cloze).
// Dùng: pnpm data:cloze-candidates [-- --dir <thư mục build>] [--raw <thư mục raw>] [--out <thư mục xuất>] [--count 25]
// Từ loại (POS) lấy từ JMdict thô qua jmdict_seq của thẻ; ứng viên cùng nhóm POS xếp trước, đại từ/thán từ/liên từ... bị loại.
// Mặc định ghi ra ngoài repo: ~/.local/share/nihongo-data/out/cloze-candidates-<n5|n4>.csv
import { readFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeCsv } from './lib/csv.mjs';
import { loadKanjiLevels } from './lib/reading.mjs';
import { buildVocabExampleMap, loadVocabExampleFiles } from './lib/vocab-examples.mjs';
import { parseJmdict } from './lib/xml.mjs';
import { CLOZE_EXCLUDED_GROUPS, clozeCandidates, clozeOf, posGroup } from './lib/vocab-cloze.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : def;
};
const buildDir = resolve(opt('--dir', join(root, 'data', 'build')));
const outDir = resolve(opt('--out', join(homedir(), '.local', 'share', 'nihongo-data', 'out')));
const rawDir = resolve(opt('--raw', join(homedir(), '.local', 'share', 'nihongo-data', 'raw')));
const count = Number(opt('--count', '25'));
mkdirSync(outDir, { recursive: true });

const nfcw = (x) => (x ?? '').normalize('NFC');
const load = (f) => JSON.parse(readFileSync(join(buildDir, f), 'utf8'));
const levelOf = new Map(load('cards.json').map((c) => [c.id, c.level]));
const examples = buildVocabExampleMap(loadVocabExampleFiles(join(root, 'data', 'vi', 'vocab-examples')), true);
const kanjiLevels = loadKanjiLevels(join(root, 'data', 'vi', 'kanji.csv'));
const details = load('vocab_details.json');
// POS: tập thẻ của câu đầu tiên có pos (câu sau bỏ trống = kế thừa).
const jm = parseJmdict(join(rawDir, 'jmdict', 'JMdict_e.xml'), new Set(details.map((v) => nfcw(v.word))), new Set(details.map((v) => nfcw(v.reading))));
const posBySeq = new Map(jm.entries.map((e) => [e.seq, e.senses.find((x) => x.pos.length)?.pos ?? []]));
const vocab = details.map((v) => ({
  card_id: v.card_id,
  pos: posBySeq.get(v.jmdict_seq) ?? [],
  group: posGroup(posBySeq.get(v.jmdict_seq)),
  level: levelOf.get(v.card_id),
  word: v.word,
  reading: v.reading,
  meaning_vi: v.meaning_vi,
  example_ja: examples.get(v.card_id)?.ja ?? null,
  example_vi: examples.get(v.card_id)?.vi ?? '',
}));

const HEADER = ['card_id', 'level', 'cau_ruby', 'cau_duc_lo', 'ban_dich', 'tu_dung', 'nghia', 'pos_tu_dung', 'so_cung_pos', 'ung_vien'];
const stats = new Map(); // `${level} ${group}` -> { rows, same, sameAll, sameAllRelaxed, total }
for (const level of ['N5', 'N4']) {
  const pool = vocab.filter((v) => v.level === level);
  const rows = [];
  for (const v of pool) {
    const cz = clozeOf(v);
    if (!cz) continue;
    const cands = clozeCandidates(v, pool, kanjiLevels, count);
    const all = clozeCandidates(v, pool, kanjiLevels, Infinity);
    const same = cands.filter((c) => c.same).length;
    const st = stats.get(`${level} ${v.group}`) ?? { rows: 0, same: 0, sameAll: 0, under: 0 };
    st.rows++;
    st.same += same;
    const nAll = all.filter((c) => c.same).length;
    st.sameAll += nAll;
    if (nAll < 3) st.under++;
    stats.set(`${level} ${v.group}`, st);
    rows.push({
      card_id: v.card_id,
      level,
      cau_ruby: v.example_ja,
      cau_duc_lo: cz.sentence,
      ban_dich: v.example_vi,
      tu_dung: v.word,
      nghia: v.meaning_vi,
      pos_tu_dung: `${v.group} (${v.pos.join(',')})`,
      so_cung_pos: same,
      ung_vien: cands.map((c) => `${c.word} = ${c.meaning_vi} [${c.group}]`).join(' | '),
    });
  }
  const file = join(outDir, `cloze-candidates-${level.toLowerCase()}.csv`);
  writeCsv(file, HEADER, rows);
  console.log(`${level}: ${rows.length}/${pool.length} từ có câu điền từ dùng được -> ${file}`);
}
console.log(`Nhóm bị loại khi làm nhiễu cho nhóm khác: ${[...CLOZE_EXCLUDED_GROUPS].join(', ')}`);
console.log('Thống kê (mỗi dòng): cùng POS trong top ' + count + ' | tổng ứng viên cùng POS | số dòng có <3 ứng viên cùng POS (nhóm noun, noun-time, adj-na, adv, counter: chỉ cùng POS; còn lại: cùng đuôi)');
for (const [k, st] of [...stats].sort()) {
  const f = (n) => (n / st.rows).toFixed(1);
  console.log(`${k.padEnd(16)} dòng=${String(st.rows).padStart(4)}  top=${f(st.same).padStart(5)}  tổng=${f(st.sameAll).padStart(6)}  <3: ${st.under}`);
}
