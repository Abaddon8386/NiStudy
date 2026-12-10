import { rubyToReading } from "@/ui/ruby-parse";
import type { KaiwaTurn } from "@/lib/learning/kaiwa";

/**
 * Văn bản của một câu đã dựng thành file âm thanh. PHẢI giống `clipText` trong scripts/audio/lib/cast.mjs
 * (test `clip-text.test.ts` đối chiếu trên toàn bộ dữ liệu): app dùng nó để biết bản dựng sẵn còn khớp nội dung hiện tại.
 */
export function clipText(ja: string, ruby?: string): string {
  return rubyToReading(ruby || ja)
    .replace(/\s+/gu, "")
    .replace(/[「」『』]/gu, "")
    .replace(/[…・]+/gu, "、")
    .replace(/\?/gu, "？")
    .replace(/!/gu, "！");
}

/** Băm 32 bit FNV-1a của các câu (cùng thuật toán với `textsSignature` ở script dựng). */
export function textsSignature(texts: string[]): string {
  let h = 0x811c9dc5;
  const s = texts.join("\n");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/** Kaiwa: lượt đối tác và phương án ĐÚNG của lượt người học, chỉ số = chỉ số lượt. */
export function kaiwaClipTexts(turns: KaiwaTurn[]): string[] {
  return turns.map((t) => {
    if (t.speaker === "u") {
      const o = t.options.find((x) => x.correct) ?? t.options[0];
      return clipText(o.ja, o.ruby);
    }
    return clipText(t.ja, t.ruby);
  });
}
