import { describe, expect, it } from "vitest";
import { reportIndicatorDirection, reportPageSlices, reportProjection } from "../report-projection";

describe("report projection and pagination", () => {
  it("uses the model base close, even if the cached change was calculated against another price", () => {
    const currentQuote = 110;
    const analysis = {
      currentPrice: 100,
      asOf: "2026-12-10T09:00:00Z",
      predictions: [{
        horizonDays: 20, expectedPrice: 102, expectedReturnPercent: (102 / currentQuote - 1) * 100,
        lowerBand: 95, upperBand: 110, mape: null, evaluationScore: null, models: [],
      }],
    };
    expect(reportProjection(analysis, 20)).toEqual({
      target: 102, basePrice: 100, baseAsOf: analysis.asOf, returnPercent: 2,
    });
    expect(reportProjection(analysis, 15)).toBeNull();
  });

  it("treats equal indicators as neutral and keeps the final PDF page remainder", () => {
    expect(reportIndicatorDirection(100, 100)).toBe("neutral");
    expect(reportIndicatorDirection(99, 100)).toBe("below");
    expect(reportIndicatorDirection(101, 100)).toBe("above");
    expect(reportPageSlices(600, 1705, 200, 280)).toEqual([
      { top: 0, height: 840 }, { top: 840, height: 840 }, { top: 1680, height: 25 },
    ]);
  });
});
