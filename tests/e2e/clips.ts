import type { Page } from "@playwright/test";
import { textsSignature } from "../../src/lib/speech/clip-text";

/** Giọng theo dàn cho hai người nói thường gặp (id a/b hoặc p/u) trong bộ giả. */
const CAST_VOICES: Record<string, string[]> = { a: ["tsumugi", "takehiro"], b: ["zundamon", "ryusei"], c: ["himari", "takehiro"] };

/**
 * Chặn `/audio/vv/manifest.json` bằng manifest giả cho các bài giả của spec. `items[id]` = { speakers: [id người nói theo thứ tự],
 * texts: văn bản clip đã chuẩn hóa (như `clipText`) }. Dựng đủ ba dàn A/B/C.
 */
export async function routeManifest(page: Page, items: Record<string, { speakers: string[]; texts: string[] }>, status = 200) {
  const out: Record<string, Record<string, unknown>> = {};
  for (const [id, it] of Object.entries(items)) {
    out[id] = {};
    for (const [cast, voices] of Object.entries(CAST_VOICES)) {
      out[id][cast] = {
        v: Object.fromEntries(it.speakers.map((s, i) => [s, voices[i % voices.length]])),
        n: it.texts.length,
        sig: textsSignature(it.texts),
        ms: it.texts.map(() => 1000),
      };
    }
  }
  await page.route("**/audio/vv/manifest.json", (r) =>
    status === 200 ? r.fulfill({ json: { version: 1, engine: "test", items: out } }) : r.fulfill({ status, body: "" }),
  );
}

export interface PlayedClip {
  src: string;
  rate: number;
  preservesPitch: boolean;
}
interface AudioWin {
  __clips: PlayedClip[];
  __advanceClip: () => void;
}

/**
 * Giả HTMLAudioElement: ghi mỗi lần play() vào window.__clips (src, playbackRate, preservesPitch) và kết thúc sau 20ms
 * (hoặc chờ `__advanceClip()` khi `hold`). `fail`: các src chứa chuỗi này sẽ bắn onerror thay vì phát.
 */
export async function fakeAudio(page: Page, opts: { fail?: string[]; hold?: boolean } = {}) {
  await page.addInitScript(
    ({ fail, hold }) => {
      const w = window as unknown as AudioWin & { __pendingClip: (() => void)[] };
      w.__clips = [];
      w.__pendingClip = [];
      w.__advanceClip = () => w.__pendingClip.shift()?.();
      class FakeAudio {
        src = "";
        playbackRate = 1;
        defaultPlaybackRate = 1;
        preservesPitch = false;
        preload = "";
        paused = true;
        onended: (() => void) | null = null;
        onerror: (() => void) | null = null;
        private token = 0;
        setAttribute() {}
        removeAttribute() {
          this.src = "";
        }
        pause() {
          this.paused = true;
          this.token++;
        }
        play() {
          const mine = ++this.token;
          this.paused = false;
          if (fail.some((f) => this.src.includes(f))) {
            setTimeout(() => this.token === mine && this.onerror?.(), 10);
            return Promise.resolve();
          }
          w.__clips.push({ src: this.src, rate: this.playbackRate, preservesPitch: this.preservesPitch });
          const end = () => {
            if (this.token === mine) this.onended?.();
          };
          if (hold) w.__pendingClip.push(end);
          else setTimeout(end, 20);
          return Promise.resolve();
        }
      }
      Object.defineProperty(window, "Audio", { configurable: true, value: FakeAudio });
    },
    { fail: opts.fail ?? [], hold: opts.hold ?? false },
  );
}

export const playedClips = (page: Page) => page.evaluate(() => (window as unknown as AudioWin).__clips);
export const advanceClip = (page: Page) => page.evaluate(() => (window as unknown as AudioWin).__advanceClip());
