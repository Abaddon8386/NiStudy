import { describe, expect, it } from "vitest";
import { clipUrl, pickClipSet, type ClipManifest } from "./clips";
import { textsSignature } from "./clip-text";

const texts = ["こんにちは。", "どうも。"];
const manifest: ClipManifest = {
  version: 1,
  items: {
    "nghe-x": {
      a: { v: { a: "tsumugi", b: "takehiro" }, n: 2, sig: textsSignature(texts), ms: [900, 800] },
      c: { v: { a: "himari", b: "takehiro" }, n: 2, sig: "khac", ms: [1, 1] },
    },
  },
};

describe("pickClipSet", () => {
  it("khớp: đường dẫn theo dàn/bài/số câu và credit theo thứ tự người nói", () => {
    const set = pickClipSet(manifest, "a", "nghe-x", texts, ["a", "b"]);
    expect(set?.url(1)).toBe("/audio/vv/a/nghe-x/1.mp3");
    expect(set?.credits).toEqual(["VOICEVOX:春日部つむぎ", "VOICEVOX:玄野武宏"]);
    expect(set?.voiceOf("b")).toBe("takehiro");
    expect(set?.voiceOf("lạ")).toBe("tsumugi");
    expect(set?.voiceOf(undefined)).toBe("tsumugi");
  });

  it("không có manifest, bài hay dàn: null (rơi về giọng máy)", () => {
    expect(pickClipSet(null, "a", "nghe-x", texts, ["a"])).toBeNull();
    expect(pickClipSet(manifest, "a", "nghe-y", texts, ["a"])).toBeNull();
    expect(pickClipSet(manifest, "b", "nghe-x", texts, ["a"])).toBeNull();
  });

  it("nội dung đã đổi sau khi dựng (số câu hoặc chữ ký): null", () => {
    expect(pickClipSet(manifest, "a", "nghe-x", [...texts, "thêm"], ["a"])).toBeNull();
    expect(pickClipSet(manifest, "a", "nghe-x", ["khác.", "どうも。"], ["a"])).toBeNull();
    expect(pickClipSet(manifest, "c", "nghe-x", texts, ["a", "b"])).toBeNull();
  });

  it("mã hóa id trong đường dẫn", () => {
    expect(clipUrl("b", "a b", 3)).toBe("/audio/vv/b/a%20b/3.mp3");
  });
});
