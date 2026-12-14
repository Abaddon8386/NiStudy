import { describe, expect, it } from "vitest";
import { isOutsideRect } from "./Dialog";

const r = { left: 100, right: 300, top: 50, bottom: 250 };

describe("isOutsideRect", () => {
  it("trong hộp (kể cả sát mép) không phải ngoài", () => {
    expect(isOutsideRect(104, 54, r)).toBe(false);
    expect(isOutsideRect(100, 50, r)).toBe(false);
    expect(isOutsideRect(300, 250, r)).toBe(false);
  });
  it("ngoài hộp ở mọi phía", () => {
    expect(isOutsideRect(99, 100, r)).toBe(true);
    expect(isOutsideRect(301, 100, r)).toBe(true);
    expect(isOutsideRect(150, 49, r)).toBe(true);
    expect(isOutsideRect(150, 251, r)).toBe(true);
  });
});
