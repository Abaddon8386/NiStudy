// Tính toán thuần cho import: thẻ trên máy chủ không còn trong build.
// Chỉ xét các cặp (kind, level) có mặt trong build (build `--levels N5` không đụng thẻ N4 đã import).

const scopeKey = (c) => `${c.kind}|${c.level ?? ''}`;

/**
 * @param {{id:string, kind:string, level:string|null, published?:boolean}[]} buildCards
 * @param {{id:string, kind:string, level:string|null, published:boolean}[]} dbCards
 * @returns {{stale:string[], toUnpublish:string[]}}
 */
export function planStaleCards(buildCards, dbCards) {
  const inBuild = new Set(buildCards.map((c) => c.id));
  const scopes = new Set(buildCards.map(scopeKey));
  const stale = [];
  const toUnpublish = [];
  for (const c of dbCards) {
    if (inBuild.has(c.id) || !scopes.has(scopeKey(c))) continue;
    stale.push(c.id);
    if (c.published) toUnpublish.push(c.id);
  }
  return { stale, toUnpublish };
}
