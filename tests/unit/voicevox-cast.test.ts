import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import config from "../../src/lib/speech/voicevox-cast.json";
import {
  assignVoices,
  clipHash,
  clipText as scriptClipText,
  inferGender,
  kaiwaLines,
  listeningLines,
  resolveGenders,
  textsSignature as scriptSig,
} from "../../scripts/audio/lib/cast.mjs";
import { clipText, kaiwaClipTexts, textsSignature } from "../../src/lib/speech/clip-text";
import type { KaiwaTurn } from "../../src/lib/learning/kaiwa";

const cfg = config as never;
const sp = (id: string, name: string, name_vi = "") => ({ id, name, name_vi });

interface Lesson {
  id: string;
  speakers: { id: string; name: string; name_vi: string }[];
  paragraphs: { ja: string; ruby: string }[][];
  turns: KaiwaTurn[];
}

function load(dir: string) {
  const out: { file: string; d: Lesson }[] = [];
  for (const lv of readdirSync(dir)) {
    for (const f of readdirSync(join(dir, lv)).filter((x) => x.endsWith(".json"))) {
      out.push({ file: `${lv}/${f}`, d: JSON.parse(readFileSync(join(dir, lv, f), "utf8")) });
    }
  }
  return out;
}

describe("cấu hình dàn giọng", () => {
  it("mọi giọng trong dàn và showcase đều có trong bảng giọng, đúng giới tính", () => {
    for (const c of Object.values(config.casts)) {
      for (const k of c.f) expect(config.voices[k as keyof typeof config.voices].gender).toBe("f");
      for (const k of c.m) expect(config.voices[k as keyof typeof config.voices].gender).toBe("m");
      for (const k of c.show) expect(k in config.voices).toBe(true);
    }
    expect(config.defaultCast in config.casts).toBe(true);
    expect(Object.values(config.voices).map((v) => v.speaker).sort((a, b) => a - b)).toEqual([2, 3, 8, 11, 13, 14]);
  });
});

describe("gán giọng theo dàn", () => {
  it("giới tính: tên kana trước, rồi gợi ý trong tên tiếng Việt, rồi xen kẽ", () => {
    expect(inferGender(sp("a", "ミン"), cfg)).toBe("m");
    expect(inferGender(sp("a", "ゆき"), cfg)).toBe("f");
    expect(inferGender(sp("a", "おんなのひと", "Người phụ nữ"), cfg)).toBe("f");
    expect(inferGender(sp("a", "せんせい", "Thầy giáo"), cfg)).toBe("m");
    expect(inferGender(sp("a", "せんせい", "Cô giáo"), cfg)).toBe("f");
    expect(inferGender(sp("a", "てんいん", "Nhân viên"), cfg)).toBeNull();
    // Chưa rõ: ngược với người đứng trước; người đầu chưa rõ thì ngược với người biết đầu tiên phía sau.
    expect(resolveGenders([sp("a", "てんいん"), sp("b", "ミン")], cfg)).toEqual(["f", "m"]);
    expect(resolveGenders([sp("a", "ミン"), sp("b", "てんいん")], cfg)).toEqual(["m", "f"]);
    expect(resolveGenders([sp("p", "てんいん"), sp("u", "あなた")], cfg)).toEqual(["f", "m"]);
  });

  it("dàn A: nữ tsumugi, nam takehiro; dàn B: zundamon và ryusei", () => {
    const s = [sp("a", "ゆき"), sp("b", "ミン")];
    expect(assignVoices(s, "a", cfg)).toEqual({ a: "tsumugi", b: "takehiro" });
    expect(assignVoices(s, "b", cfg)).toEqual({ a: "zundamon", b: "ryusei" });
    expect(assignVoices(s, "c", cfg, 0)).toEqual({ a: "himari", b: "takehiro" });
  });

  it("dàn C xoay giọng nữ theo bài để dùng cả metan; dàn A không xoay", () => {
    const s = [sp("a", "ゆき"), sp("b", "ミン")];
    expect(assignVoices(s, "c", cfg, 1).a).toBe("metan");
    expect(assignVoices(s, "a", cfg, 1).a).toBe("tsumugi");
  });

  it("ba người: mỗi người một giọng khác nhau theo thứ tự cố định", () => {
    const s = [sp("a", "てんいん", "Nhân viên"), sp("b", "ミン"), sp("c", "ゆき")];
    // a = nữ (ngược với người sau là nam), b = nam, c = nữ thứ hai.
    expect(assignVoices(s, "a", cfg)).toEqual({ a: "tsumugi", b: "takehiro", c: "himari" });
    const v = Object.values(assignVoices(s, "b", cfg));
    expect(new Set(v).size).toBe(3);
  });

  it("dàn không có: lỗi rõ ràng", () => {
    expect(() => assignVoices([sp("a", "ゆき")], "z", cfg)).toThrow();
  });
});

describe("văn bản và băm câu", () => {
  it("clipText: dùng cách đọc từ ruby, bỏ khoảng trắng/ngoặc, … thành ngắt, ? toàn chiều rộng", () => {
    expect(scriptClipText("二十日です", "二十日[はつか]です")).toBe("はつかです");
    expect(scriptClipText("a", "「さくら」でおりて… ゆきさんは?")).toBe("さくらでおりて、ゆきさんは？");
  });

  it("băm đổi khi đổi engine, giọng hoặc văn bản", () => {
    const h = clipHash("0.26.2", 8, "あ");
    expect(h).toBe(clipHash("0.26.2", 8, "あ"));
    expect(h).not.toBe(clipHash("0.26.3", 8, "あ"));
    expect(h).not.toBe(clipHash("0.26.2", 11, "あ"));
    expect(h).not.toBe(clipHash("0.26.2", 8, "い"));
  });

  it("phần script và phần app cho cùng văn bản và chữ ký trên toàn bộ bài nghe và kaiwa", () => {
    const listening = load("data/vi/listening");
    const kaiwa = load("data/vi/kaiwa");
    expect(listening.length).toBe(40);
    expect(kaiwa.length).toBe(30);
    for (const { file, d } of listening) {
      const sentences = d.paragraphs.flat();
      const a = listeningLines(d).map((l) => l.text);
      const b = sentences.map((s) => clipText(s.ja, s.ruby));
      expect(b, file).toEqual(a);
      expect(textsSignature(b)).toBe(scriptSig(a));
      // Phát được 100% bằng kana (chữ Hán còn lại sẽ bị đọc sai).
      for (const t of a) expect(/\p{Script=Han}/u.test(t), `${file}: ${t}`).toBe(false);
    }
    for (const { file, d } of kaiwa) {
      const a = kaiwaLines(d).map((l) => l.text);
      expect(kaiwaClipTexts(d.turns), file).toEqual(a);
      for (const t of a) expect(/\p{Script=Han}/u.test(t), `${file}: ${t}`).toBe(false);
    }
  });

  it("mọi bài đều gán đủ người nói bằng giọng có thật ở cả ba dàn", () => {
    for (const { d } of [...load("data/vi/listening"), ...load("data/vi/kaiwa")]) {
      for (const c of Object.keys(config.casts)) {
        const v = assignVoices(d.speakers, c, cfg, 3);
        for (const s of d.speakers) expect(v[s.id] in config.voices).toBe(true);
      }
    }
  });
});

describe("kết quả dựng (khi đã chạy `pnpm audio:build`)", () => {
  const mp = "public/audio/vv/manifest.json";
  it.skipIf(!existsSync(mp))("manifest khớp dữ liệu hiện tại: mọi bài có đủ ba dàn, đúng số câu, chữ ký và giọng", () => {
    const m = JSON.parse(readFileSync(mp, "utf8"));
    const all = [
      ...load("data/vi/listening").map((x) => ({ ...x, lines: listeningLines(x.d) })),
      ...load("data/vi/kaiwa").map((x) => ({ ...x, lines: kaiwaLines(x.d) })),
    ];
    for (const { file, d, lines } of all) {
      for (const c of Object.keys(config.casts)) {
        const e = m.items[d.id]?.[c];
        expect(e, `${file} ${c}`).toBeTruthy();
        expect(e.n).toBe(lines.length);
        expect(e.sig).toBe(scriptSig(lines.map((l) => l.text)));
        expect(e.ms.length).toBe(lines.length);
        for (let n = 0; n < lines.length; n++) {
          expect(existsSync(`public/audio/vv/${c}/${d.id}/${n}.mp3`), `${c}/${d.id}/${n}`).toBe(true);
        }
      }
    }
    for (const k of Object.keys(config.voices)) expect(existsSync(`public/audio/vv/sample/${k}.mp3`)).toBe(true);
  });
});
