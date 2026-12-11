import { describe, expect, it } from "vitest";
import { annualizedPortfolioVolatility } from "../quant/portfolio-risk";

function holding(returns: number[], value = 100) {
  let close = 100;
  const history = [{ date: "2026-11-01", close }];
  returns.forEach((change, i) => {
    close *= 1 + change;
    history.push({ date: "2026-11-0" + (i + 2), close });
  });
  return { value, history };
}

describe("annualized portfolio volatility", () => {
  const a = holding([0.01, -0.01, 0.01, -0.01]);
  const individual = Math.sqrt(4 / 3 * 252);

  it("matches a single asset and keeps perfectly correlated risk", () => {
    expect(annualizedPortfolioVolatility([a], 4)).toBeCloseTo(individual);
    expect(annualizedPortfolioVolatility([a, a], 4)).toBeCloseTo(individual);
  });

  it("captures independent and offsetting returns", () => {
    const orthogonal = holding([0.01, 0.01, -0.01, -0.01]);
    const opposite = holding([-0.01, 0.01, -0.01, 0.01]);
    expect(annualizedPortfolioVolatility([a, orthogonal], 4)).toBeCloseTo(individual / Math.sqrt(2));
    expect(annualizedPortfolioVolatility([a, opposite], 4)).toBeCloseTo(0, 8);
  });

  it("requires matching start and end dates for each return", () => {
    const missing = { ...a, history: a.history.filter((_, index) => index !== 1) };
    expect(annualizedPortfolioVolatility([a, missing], 3)).toBeNull();
    expect(annualizedPortfolioVolatility([a, missing], 2)).toBeCloseTo(Math.sqrt(2 * 252));
    expect(annualizedPortfolioVolatility([a, { ...a, value: 0 }], 2)).toBeNull();
  });
});
