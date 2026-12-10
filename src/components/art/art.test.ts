import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SKILLS } from "@/ui/skills";
import { Art } from "./Art";

describe("tranh vẽ bằng code", () => {
  for (const s of SKILLS) {
    describe(s.id, () => {
      const html = renderToStaticMarkup(createElement(Art, { scene: s.id }));
      const svg = html.slice(html.indexOf("<svg"), html.lastIndexOf("</svg>") + 6);

      it("là hình trang trí (aria-hidden), có viewBox 800×480", () => {
        expect(html).toContain('aria-hidden="true"');
        expect(html).toContain(`data-art="${s.id}"`);
        expect(svg).toContain('viewBox="0 0 800 480"');
      });
      it("nhẹ: mã SVG dưới 12KB", () => {
        expect(svg.length).toBeLessThan(12000);
      });
      it("không tải ảnh hay tài nguyên ngoài", () => {
        expect(svg).not.toMatch(/<image|<img|href=|src=|url\((?!#)/);
      });
    });
  }

  it("pha đêm gắn data-phase; bỏ trống thì không có thuộc tính", () => {
    expect(renderToStaticMarkup(createElement(Art, { scene: "on-tap", phase: "night" }))).toContain('data-phase="night"');
    expect(renderToStaticMarkup(createElement(Art, { scene: "on-tap" }))).not.toContain("data-phase");
  });

  it("hai bản vẽ cùng cảnh trên một trang không trùng id gradient", () => {
    const html = renderToStaticMarkup(createElement("div", null, createElement(Art, { scene: "doc" }), createElement(Art, { scene: "doc" })));
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
