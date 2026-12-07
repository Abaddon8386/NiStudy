export function planStaleCards(
  buildCards: { id: string; kind: string; level: string | null; published?: boolean }[],
  dbCards: { id: string; kind: string; level: string | null; published: boolean }[],
): { stale: string[]; toUnpublish: string[] };
