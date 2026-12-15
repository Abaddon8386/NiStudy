import { describe, expect, it } from "vitest";
import type { SessionCard } from "./queue";
import { COMEBACK_BATCH, COMEBACK_DUE_MIN, dueCount, pickComebackBatch, shouldOfferComeback } from "./comeback";

const card = (id: string, isNew: boolean): SessionCard => ({
  card: { id, kind: "vocab", level: "N5" },
  details: null,
  state: null,
  isNew,
});
const queue = (due: number, fresh: number) => [
  ...Array.from({ length: due }, (_, i) => card(`d${i}`, false)),
  ...Array.from({ length: fresh }, (_, i) => card(`n${i}`, true)),
];

describe("quay lại sau khi nghỉ", () => {
  it("chỉ đếm thẻ đến hạn, không đếm thẻ mới", () => {
    expect(dueCount(queue(5, 7))).toBe(5);
  });
  it("hiện gợi ý từ đúng ngưỡng; thẻ mới không góp vào ngưỡng", () => {
    expect(shouldOfferComeback(queue(COMEBACK_DUE_MIN - 1, 20))).toBe(false);
    expect(shouldOfferComeback(queue(COMEBACK_DUE_MIN, 0))).toBe(true);
    expect(shouldOfferComeback([])).toBe(false);
  });
  it("lấy 30 thẻ đến hạn đầu hàng chờ theo thứ tự, bỏ thẻ mới", () => {
    const picked = pickComebackBatch(queue(80, 10));
    expect(picked).toHaveLength(COMEBACK_BATCH);
    expect(picked.every((c) => !c.isNew)).toBe(true);
    expect(picked.map((c) => c.card.id)).toEqual(Array.from({ length: 30 }, (_, i) => `d${i}`));
  });
  it("ít hơn 30 thẻ đến hạn thì lấy hết", () => {
    expect(pickComebackBatch(queue(10, 5))).toHaveLength(10);
  });
});
