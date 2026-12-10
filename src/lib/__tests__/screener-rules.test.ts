import { describe, expect, it } from "vitest";
import {
  format52WeekRange,
  isNear52WeekHigh,
  isNear52WeekLow,
  isWithinChangeRange,
  rankTopMovers,
} from "../screener-rules";

describe("screener numeric boundaries", () => {
  it("supports unbounded and inclusive change thresholds and rejects contradictions", () => {
    expect(isWithinChangeRange(99.99, -Infinity, Infinity)).toBe(true);
    expect(isWithinChangeRange(10, 10, 10)).toBe(true);
    expect(isWithinChangeRange(10.01, 10, 10)).toBe(false);
    expect(isWithinChangeRange(5, 10, -10)).toBe(false);
  });

  it("defines the retained strict 15 percent near-range boundaries", () => {
    expect(isNear52WeekLow(114.99, 100)).toBe(true);
    expect(isNear52WeekLow(115, 100)).toBe(false);
    expect(isNear52WeekHigh(85.01, 100)).toBe(true);
    expect(isNear52WeekHigh(85, 100)).toBe(false);
    expect(isNear52WeekLow(99, 100)).toBe(false);
    expect(isNear52WeekHigh(101, 100)).toBe(false);
  });

  it("displays unavailable 52-week endpoints as dashes", () => {
    expect(format52WeekRange(0, 120)).toBe("— / 120,00");
    expect(format52WeekRange(80, 0)).toBe("80,00 / —");
  });

  it("ranks the top ten gainers and losers by raw change values", () => {
    const rows = Array.from({ length: 12 }, (_, index) => ({
      symbol: `BIST${index.toString().padStart(2, "0")}`,
      changePercent: index < 10 ? index + 0.01 : -(index - 8) - 0.01,
    }));
    expect(rankTopMovers(rows, "gainers")).toHaveLength(10);
    expect(rankTopMovers(rows, "gainers")[0].changePercent).toBe(9.01);
    expect(rankTopMovers(rows, "losers")[0].changePercent).toBe(-3.01);
  });
});
