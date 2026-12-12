import { describe, expect, it } from "vitest";
import { runWalkForwardBacktest } from "../backtest";

const history = Array.from({ length: 71 }, (_, i) => ({
  date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(),
  open: 99 + i,
  high: 102 + i,
  low: 98 + i,
  close: 100 + i,
  volume: 1000,
}));

describe("walk-forward evaluation", () => {
  it("predicts using past candles only and aligns each forecast to its target date", async () => {
    const seen: number[] = [];
    const result = await runWalkForwardBacktest(
      history,
      "TEST",
      async (past) => {
        seen.push(past.length);
        return past.at(-1)!.close + 5;
      },
    );
    expect(seen).toEqual([51, 56, 61, 66]);
    expect(result.points[0].originDate).toBe(history[50].date);
    expect(result.points[0].date).toBe(history[55].date);
    expect(result.points[0].entryPrice).toBe(history[51].open);
    expect(result.mape).toBe(0);
    expect(result.mae).toBe(0);
    expect(result.rmse).toBe(0);
    expect(result.mase).toBe(0);
    expect(result.baselineNaiveMae).toBe(5);
    expect(result.maxDrawdown).toBe(0);
    expect(result.directionAccuracy).toBe(100);
    expect(result.strategyReturn).toBeCloseTo((170 / 150 - 1) * 100, 8);
    expect(result.buyHoldReturn).toBeCloseTo(result.strategyReturn, 8);
  });

  it("distinguishes staying in cash from buying and holding the stock", async () => {
    const result = await runWalkForwardBacktest(
      history,
      "TEST",
      async (past) => past.at(-1)!.close - 5,
    );
    expect(result.strategyReturn).toBe(0);
    expect(result.buyHoldReturn).toBeGreaterThan(0);
    expect(result.trades).toBe(0);
    expect(result.directionAccuracy).toBe(0);
  });

  it("uses the next session open for execution and compounds non-overlapping trades", async () => {
    const prices = history.map((c) => ({ ...c }));
    prices[51].open = 160;
    prices[51].high = 162;
    const result = await runWalkForwardBacktest(
      prices,
      "TEST",
      async (past) => past.at(-1)!.close + 5,
    );
    expect(result.strategyReturn).toBeCloseTo((170 / 160 - 1) * 100, 8);
    expect(result.points[0].entryPrice).toBe(160);
    expect(result.points[0].tradeReturn).toBeLessThan(0);
  });

  it("charges two sides of commission and slippage and one full spread", async () => {
    const result = await runWalkForwardBacktest(history, "TEST", async (past) => past.at(-1)!.close + 5,
      { commissionBps: 10, spreadBps: 20, slippageBps: 5 });
    const first = result.points[0];
    expect(first.netTradeReturn).toBeCloseTo((first.actualAtHorizon * 0.9975 /
      (first.entryPrice * 1.0025) - 1) * 100, 10);
    expect(result.strategyNetReturn).toBeLessThan(result.strategyReturn);
    expect(result.buyHoldNetReturn).toBeCloseTo((result.points.at(-1)!.actualAtHorizon * 0.9975 /
      (first.entryPrice * 1.0025) - 1) * 100, 10);
    expect(result.heldOutSampleCount).toBe(2);
    expect(result.heldOut).toBeNull();
  });

  it("holds out a fixed final period, excludes split-crossing origins and compares its naive baseline", async () => {
    const longer = Array.from({ length: 128 }, (_, i) => ({
      ...history[0], date: new Date(Date.UTC(2025, 0, i + 1)).toISOString(),
      open: 100 + i, low: 99 + i, high: 101 + i, close: 100 + i,
    }));
    const seen: string[] = [];
    const result = await runWalkForwardBacktest(longer, "TEST", async (past) => {
      seen.push(past.at(-1)!.date);
      return past.at(-1)!.close + 5;
    });
    expect(seen).toEqual(result.points.map((point) => point.originDate));
    expect(result.heldOutFrom).toBe(longer[102].date);
    expect(result.points.find((point) => point.originDate < result.heldOutFrom && point.date >= result.heldOutFrom)).toBeDefined();
    expect(result.heldOutSampleCount).toBe(4);
    expect(result.heldOut).toMatchObject({ mae: 0, baselineNaiveMae: 5, strategyNetReturn: null, buyHoldNetReturn: null });
    const withCosts = await runWalkForwardBacktest(longer, "TEST", async (past) => past.at(-1)!.close + 5,
      { commissionBps: 10, spreadBps: 20, slippageBps: 5 });
    const heldOut = withCosts.points.filter((point) => point.originDate >= withCosts.heldOutFrom);
    expect(withCosts.heldOut?.buyHoldNetReturn).toBeCloseTo((heldOut.at(-1)!.actualAtHorizon * 0.9975 /
      (heldOut[0].entryPrice * 1.0025) - 1) * 100, 10);
  });

  it("rejects invalid trading costs before the predictor runs", async () => {
    const predictor = async () => { throw new Error("Predictor should not run"); };
    await expect(runWalkForwardBacktest(history, "TEST", predictor,
      { commissionBps: -1, spreadBps: 0, slippageBps: 0 })).rejects.toThrow("baz puan");
  });

  it("rejects insufficient, unsorted or invalid prediction data", async () => {
    await expect(
      runWalkForwardBacktest(history.slice(0, 50), "TEST", async () => 1),
    ).rejects.toThrow();
    await expect(
      runWalkForwardBacktest([...history].reverse(), "TEST", async () => 1),
    ).rejects.toThrow();
    await expect(
      runWalkForwardBacktest(history, "TEST", async () => NaN),
    ).rejects.toThrow();
  });

  it("rejects future-dated observations rather than backtesting unfinished data", async () => {
    const futureHistory = history.map((c, index) => ({
      ...c,
      date: new Date(Date.now() + (index + 1) * 86_400_000).toISOString(),
    }));
    await expect(
      runWalkForwardBacktest(futureHistory, "TEST", async () => 100),
    ).rejects.toThrow("geçmişe ait");
  });

  it("rejects a provider-marked partial session candle", async () => {
    const partial: Array<(typeof history)[number] & { partial?: boolean }> = history.map((c) => ({ ...c }));
    partial[partial.length - 1].partial = true;
    await expect(
      runWalkForwardBacktest(partial, "TEST", async () => 100),
    ).rejects.toThrow("Kısmi seans");
  });
});
