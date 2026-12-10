import { describe, expect, it } from "vitest";
import { dayPhase, phaseIsDark } from "./day-phase";

describe("dayPhase", () => {
  it("chia đúng bốn pha ở các mốc biên", () => {
    expect(dayPhase(4)).toBe("night");
    expect(dayPhase(5)).toBe("dawn");
    expect(dayPhase(9)).toBe("dawn");
    expect(dayPhase(10)).toBe("day");
    expect(dayPhase(15)).toBe("day");
    expect(dayPhase(16)).toBe("dusk");
    expect(dayPhase(18)).toBe("dusk");
    expect(dayPhase(19)).toBe("night");
    expect(dayPhase(23)).toBe("night");
    expect(dayPhase(0)).toBe("night");
  });
  it("làm tròn xuống và gói theo 24 giờ", () => {
    expect(dayPhase(9.99)).toBe("dawn");
    expect(dayPhase(24)).toBe("night");
    expect(dayPhase(29)).toBe("dawn");
    expect(dayPhase(-1)).toBe("night");
  });
  it("chỉ pha đêm là nền tối", () => {
    expect(phaseIsDark("night")).toBe(true);
    expect(phaseIsDark("dusk")).toBe(false);
  });
});
