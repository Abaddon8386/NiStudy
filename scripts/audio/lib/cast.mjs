// Gán giọng VOICEVOX theo "dàn giọng" và dựng danh sách câu cần đọc. Hàm thuần, dùng chung cho script dựng và test.
// Cấu hình ở src/lib/speech/voicevox-cast.json (một nguồn duy nhất).
import { createHash } from 'node:crypto';
import { rubyToReading } from '../../../src/ui/ruby-parse.ts';

/** Giới tính của một người nói: theo tên kana, rồi gợi ý trong tên tiếng Việt; không rõ thì trả null. */
export function inferGender(speaker, config) {
  const byName = config.genderByName?.[speaker.name];
  if (byName) return byName;
  const vi = `${speaker.name_vi ?? ''} `;
  for (const h of config.genderHints ?? []) {
    if (new RegExp(h.pattern, 'iu').test(vi)) return h.gender;
  }
  return null;
}

/** Điền giới tính còn thiếu: ngược với người đứng trước (hoặc người biết đầu tiên phía sau); không ai biết thì người đầu là nữ. */
export function resolveGenders(speakers, config) {
  const g = speakers.map((s) => inferGender(s, config));
  for (let i = 0; i < g.length; i++) {
    if (g[i]) continue;
    if (i > 0 && g[i - 1]) {
      g[i] = g[i - 1] === 'f' ? 'm' : 'f';
      continue;
    }
    const nextKnown = g.slice(i + 1).find(Boolean);
    g[i] = nextKnown ? (nextKnown === 'f' ? 'm' : 'f') : i % 2 === 0 ? 'f' : 'm';
  }
  return g;
}

/**
 * Giọng cho từng người nói của một bài trong một dàn: { [speakerId]: voiceKey }.
 * Người thứ n cùng giới tính trong bài lấy giọng thứ n của bảng giới tính đó (vòng lại khi hết).
 * `lessonIndex` chỉ dùng cho dàn có `rotateF` = N (N giọng nữ đầu xoay vòng theo bài để dàn dùng đủ cả hai giọng nữ).
 */
export function assignVoices(speakers, castKey, config, lessonIndex = 0) {
  const cast = config.casts[castKey];
  if (!cast) throw new Error(`Dàn giọng không có: ${castKey}`);
  const genders = resolveGenders(speakers, config);
  const used = { f: 0, m: 0 };
  const out = {};
  speakers.forEach((s, i) => {
    const g = genders[i];
    let pool = cast[g];
    if (g === 'f' && cast.rotateF) {
      // Xoay vòng trong `rotateF` giọng nữ đầu (dàn C: himari/metan) theo bài; các giọng sau giữ nguyên chỗ.
      const span = Math.min(cast.rotateF, pool.length);
      const k = lessonIndex % span;
      pool = [...pool.slice(k, span), ...pool.slice(0, k), ...pool.slice(span)];
    }
    out[s.id] = pool[used[g] % pool.length];
    used[g] += 1;
  });
  return out;
}

/** Văn bản đưa vào VOICEVOX: cách đọc kana lấy từ ruby (không đưa kanji thô), bỏ khoảng trắng và dấu ngoặc, … thành ngắt nghỉ. */
export function clipText(ja, ruby) {
  return rubyToReading(ruby || ja)
    .replace(/\s+/gu, '')
    .replace(/[「」『』]/gu, '')
    .replace(/[…・]+/gu, '、')
    .replace(/\?/gu, '？')
    .replace(/!/gu, '！');
}

/** Bài nghe: mọi câu theo thứ tự trải phẳng các đoạn (khớp `flattenSentences`). */
export function listeningLines(lesson) {
  return lesson.paragraphs.flat().map((s, n) => ({ n, speaker: s.speaker, text: clipText(s.ja, s.ruby) }));
}

/** Kaiwa: lượt đối tác ('p') và phương án ĐÚNG của lượt người học ('u'), chỉ số n là chỉ số lượt (khớp `turns`). */
export function kaiwaLines(script) {
  return script.turns.map((t, n) => {
    if (t.speaker === 'u') {
      const o = t.options.find((x) => x.correct) ?? t.options[0];
      return { n, speaker: 'u', text: clipText(o.ja, o.ruby) };
    }
    return { n, speaker: t.speaker, text: clipText(t.ja, t.ruby) };
  });
}

/** Mã băm một câu: đổi giọng, văn bản hay phiên bản engine thì băm đổi và câu đó được dựng lại. */
export function clipHash(engine, speakerId, text) {
  return createHash('sha1').update(`${engine}\n${speakerId}\n${text}`).digest('hex').slice(0, 12);
}

/** Băm 32 bit FNV-1a của chuỗi các câu: app dùng đúng hàm này (TS) để biết bản nghe có khớp văn bản hiện tại không. */
export function textsSignature(texts) {
  let h = 0x811c9dc5;
  const s = texts.join('\n');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}
