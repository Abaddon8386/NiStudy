export type RecordingSource = "noi" | "kaiwa";

const SEP = "|";

/** `${userId}|${source}|${itemId}|${lineIndex}` (đặc tả G mục 3). Ký tự `|` trong id bị đổi thành `_` để khóa luôn tách được. */
export function recordingKey(userId: string, source: RecordingSource, itemId: string, lineIndex: number): string {
  const clean = (s: string) => s.split(SEP).join("_");
  return [clean(userId), source, clean(itemId), String(lineIndex)].join(SEP);
}

/** userId nằm đầu khóa; chuỗi lạ trả null. */
export function userIdOfKey(key: string): string | null {
  const i = key.indexOf(SEP);
  return i > 0 ? key.slice(0, i) : null;
}
