import type { MockTest } from "./types";

/**
 * Chữ ký ổn định của một đề: mã băm (FNV-1a 32 bit) của id câu, các đáp án đã trộn và chỉ số đáp án đúng.
 * Lưu kèm tiến độ/lịch sử để biết đề dựng lại từ (cấp, seed) có còn giống lúc làm không: nội dung đã
 * published đổi thì đề đổi theo, và đáp án cũ sẽ gán nhầm câu.
 */
export function testSignature(test: MockTest): string {
  let h = 0x811c9dc5;
  const feed = (s: string) => {
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    h ^= 0xff; // ngăn cách trường
    h = Math.imul(h, 0x01000193) >>> 0;
  };
  for (const section of test.sections) {
    for (const q of section.questions) {
      feed(q.id);
      feed(String(q.correct));
      for (const o of q.options) feed(o);
    }
  }
  return h.toString(16).padStart(8, "0");
}

/** Chữ ký đã lưu có khớp đề dựng lại không. Thiếu chữ ký (bản lưu cũ) coi như không khớp. */
export function signatureMatches(saved: string | undefined, test: MockTest): boolean {
  return typeof saved === "string" && saved === testSignature(test);
}
