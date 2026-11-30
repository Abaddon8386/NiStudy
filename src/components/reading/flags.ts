export const FURIGANA_KEY = "nihongo:reading-furigana";
export const TRANSLATION_KEY = "nihongo:reading-translation";

export function readFlag(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === "1";
  } catch {
    return fallback;
  }
}
export function writeFlag(key: string, value: boolean) {
  try {
    localStorage.setItem(key, value ? "1" : "0");
  } catch {
    /* không ghi được thì chỉ đổi trong phiên */
  }
}
