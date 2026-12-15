import { browserStorage } from "@/lib/mock-test/storage";
import { addMistakes, loadMistakes, saveMistakes, type MistakeInput } from "./mistakes";

/** Ghi thêm câu sai của một người dùng vào localStorage. Không có userId hoặc không ghi được thì bỏ qua. */
export function recordMistakes(userId: string | null | undefined, inputs: readonly (MistakeInput | null)[]): void {
  if (!userId) return;
  const ok = inputs.filter((m): m is MistakeInput => m !== null);
  if (ok.length === 0) return;
  const st = browserStorage();
  saveMistakes(st, userId, addMistakes(loadMistakes(st, userId), ok, Date.now()));
}
