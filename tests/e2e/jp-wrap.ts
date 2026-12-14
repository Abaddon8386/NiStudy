import { expect, type Locator } from "@playwright/test";

/**
 * Kiểm ngắt dòng câu Nhật (`.jp-phrase` trong src/ui/Ruby.tsx): trong vùng `scope`, mọi cụm vừa chiều rộng
 * khối chứa đều nằm trọn một dòng (đo chữ gốc, bỏ <rt>), và không có dấu 。、 nào đứng đầu dòng.
 */
export async function expectJapaneseWrapsByPhrase(scope: Locator) {
  const r = await scope.evaluate((root) => {
    const phrases = [...root.querySelectorAll<HTMLElement>(".jp-phrase")];
    const bad: string[] = [];
    let measured = 0;
    for (const p of phrases) {
      const box = p.parentElement!.getBoundingClientRect();
      const texts: Text[] = [];
      const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!(n.parentElement?.closest("rt,rp") || n.parentElement?.closest("[class*=sr-only]"))) texts.push(n as Text);
      }
      const tops = new Set<number>();
      let punctAtLineStart = false;
      let firstTop: number | null = null;
      for (const t of texts) {
        const rg = document.createRange();
        rg.selectNodeContents(t);
        for (const rc of rg.getClientRects()) {
          if (rc.width < 1) continue;
          tops.add(Math.round(rc.top / 4));
          if (firstTop === null) firstTop = rc.top;
        }
        const chars = t.data;
        for (let i = 0; i < chars.length; i++) {
          if (!/[。、]/u.test(chars[i])) continue;
          const c = document.createRange();
          c.setStart(t, i);
          c.setEnd(t, i + 1);
          const cr = c.getBoundingClientRect();
          // Đầu dòng: sát lề trái của khối chứa.
          if (cr.left - box.left < 4) punctAtLineStart = true;
        }
      }
      const fits = p.getBoundingClientRect().width <= box.width - 1;
      measured++;
      if (punctAtLineStart) bad.push(`dấu câu đầu dòng: ${p.textContent}`);
      if (fits && tops.size > 1 && p.textContent && p.textContent.length < 20) bad.push(`gãy giữa cụm: ${p.textContent}`);
    }
    return { measured, bad };
  });
  expect(r.measured, "không có .jp-phrase nào").toBeGreaterThan(0);
  expect(r.bad).toEqual([]);
}
