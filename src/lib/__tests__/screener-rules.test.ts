import {
  compareDecimal,
  comparePercentChange,
  comparePriceReturns,
  formatDecimalFixed,
  multiplyDecimal,
  multiplyDecimalText,
  formatPercentChangeFixed,
  subtractDecimalText,
  sumDecimals,
  sumDecimalTexts,
} from "../decimal";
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

it("distinguishes exact returns and thresholds before display rounding", () => {
  expect(comparePercentChange("0.30", "0.32997", "10")).toBe(-1);
  expect(comparePercentChange("0.30", "0.33", "10")).toBe(0);
  expect(comparePercentChange("0.30", "0.33003", "10")).toBe(1);
  expect(comparePriceReturns("1", "1.10000000000000001", "30", "33")).toBe(1);
  expect(compareDecimal("1000.00000000000000001", "1000")).toBe(1);
  expect(isNear52WeekLow("114.99999999999999999", "100")).toBe(true);
  expect(isNear52WeekLow("115.00000000000000000", "100")).toBe(false);
});

it("keeps portfolio amount arithmetic and CSV rounding in decimal space", () => {
  expect(multiplyDecimal("0.10", 3)).toBe(0.3);
  expect(sumDecimals(["0.10", "0.20", "0.03"])).toBe(0.33);
  expect(formatDecimalFixed("0.005", 2)).toBe("0.01");
  expect(formatDecimalFixed("-0.005", 2)).toBe("-0.01");
  expect(formatDecimalFixed("123456789012345.6789", 2)).toBe(
    "123456789012345.68",
  );
  expect(multiplyDecimalText("123456789012345.6789", 3)).toBe(
    "370370367037037.0367",
  );
  expect(subtractDecimalText("0.30", "0.10")).toBe("0.20");
  expect(sumDecimalTexts(["123456789012345.6789", "0.3211"])).toBe(
    "123456789012346.0000",
  );
  expect(formatPercentChangeFixed("100", "102")).toBe("2.00");
  expect(formatPercentChangeFixed("105", "100")).toBe("-4.76");
});
