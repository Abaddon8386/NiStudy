import type { Page } from "@playwright/test";

export interface FakeVoice {
  name: string;
  lang?: string;
  localService?: boolean;
  voiceURI?: string;
}

export interface Utt {
  lang: string;
  text: string;
  pitch: number;
  rate: number;
  voiceURI: string | null;
}

interface Win {
  __utt: Utt[];
  __showVoices: () => void;
}

/** Giả speechSynthesis có nhiều giọng; ghi mỗi câu phát (kèm voiceURI, pitch, rate) vào window.__utt. `prefs` đặt sẵn localStorage. */
export async function fakeVoices(
  page: Page,
  voices: FakeVoice[],
  opts: { prefs?: Record<string, string>; late?: boolean } = {},
) {
  await page.addInitScript(
    ({ voices, prefs, late }) => {
      const w = window as unknown as Win;
      w.__utt = [];
      const all = voices.map((v) => ({
        name: v.name,
        lang: v.lang ?? "ja-JP",
        localService: v.localService ?? true,
        default: false,
        voiceURI: v.voiceURI ?? v.name,
      }));
      let list = late ? [] : all;
      const cbs = new Set<() => void>();
      w.__showVoices = () => {
        list = all;
        cbs.forEach((cb) => cb());
      };
      class FakeUtterance {
        text: string;
        lang = "";
        rate = 1;
        pitch = 1;
        voice: { voiceURI: string } | null = null;
        onend?: () => void;
        onerror?: () => void;
        constructor(text: string) {
          this.text = text;
        }
      }
      Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: FakeUtterance });
      Object.defineProperty(window, "speechSynthesis", {
        configurable: true,
        value: {
          getVoices: () => list,
          speak: (u: FakeUtterance) => {
            w.__utt.push({ lang: u.lang, text: u.text, pitch: u.pitch, rate: u.rate, voiceURI: u.voice?.voiceURI ?? null });
            setTimeout(() => u.onend?.(), 20);
          },
          cancel: () => {},
          addEventListener: (type: string, cb: () => void) => {
            if (type === "voiceschanged") cbs.add(cb);
          },
          removeEventListener: (type: string, cb: () => void) => {
            if (type === "voiceschanged") cbs.delete(cb);
          },
        },
      });
      // Chỉ đặt lần đầu: tải lại trang phải giữ đúng lựa chọn người dùng đã lưu.
      if (!sessionStorage.getItem("__prefs_set")) {
        sessionStorage.setItem("__prefs_set", "1");
        for (const [k, val] of Object.entries(prefs)) localStorage.setItem(k, val);
      }
    },
    { voices, prefs: opts.prefs ?? {}, late: opts.late ?? false },
  );
}

export const utterances = (page: Page) => page.evaluate(() => (window as unknown as Win).__utt);
