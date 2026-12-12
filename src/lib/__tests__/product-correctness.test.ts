import { afterEach, describe, expect, it, vi } from "vitest";
import {
  initialSimulation,
  simulationReducer,
  simulationPrice,
  simulationSeries,
  simulationValue,
} from "../simulation";
import { sessionReturn } from "../returns";
import { canValueTryPortfolio } from "../portfolio-policy";
import { createLocalDataStores, DATA_KEYS } from "../local-data";
import { alarmEvent, alarmQuoteIssue } from "../alarm-events";
import { formatShareVolume } from "../decimal";
import type { MarketQuote } from "../market-feed";
afterEach(() => vi.useRealTimers());
const quote = (currency = "TRY", asOf = "2026-11-13T10:00:00Z") =>
  ({ price: 150, currency, asOf }) as MarketQuote;
function memory() {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
  return { values, storage, stores: createLocalDataStores(() => storage) };
}
describe("simulation trading and a single scenario series", () => {
  it.each([-10, 0, NaN, Infinity, -Infinity, 1.5])(
    "rejects invalid quantity %s without changing money or positions",
    (lots) => {
      const state = initialSimulation();
      for (const side of ["AL", "SAT"] as const) {
        const next = simulationReducer(state, {
          type: "trade",
          side,
          symbol: "THYAO",
          lots,
        });
        expect(next.error).toBeTruthy();
        expect(next.balance).toBe(100_000);
        expect(next.portfolio).toEqual({});
        expect(next.trades).toEqual([]);
      }
    },
  );
  it("uses the same last chart price for trades and valuation, unchanged by another symbol or render", () => {
    const state = initialSimulation();
    const price = simulationPrice("THYAO", state.day);
    const series = simulationSeries("THYAO", state.day);
    const bought = simulationReducer(state, {
      type: "trade",
      side: "AL",
      symbol: "THYAO",
      lots: 10,
    });
    simulationPrice("GARAN", state.day);
    expect(simulationSeries("THYAO", state.day)).toEqual(series);
    expect(bought.trades[0].price).toBe(series.at(-1));
    expect(simulationValue(bought)).toBeCloseTo(price * 10);
    expect(bought.balance + simulationValue(bought)).toBeCloseTo(100_000);
    const sold = simulationReducer(bought, {
      type: "trade",
      side: "SAT",
      symbol: "THYAO",
      lots: 10,
    });
    expect(sold.balance).toBe(100_000);
    expect(sold.portfolio).toEqual({});
  });
  it("rejects overselling and insufficient funds; next day is the only market advance", () => {
    const start = initialSimulation();
    expect(
      simulationReducer(start, {
        type: "trade",
        side: "AL",
        symbol: "THYAO",
        lots: 1_000_000,
      }).error,
    ).toBeTruthy();
    const bought = simulationReducer(start, {
      type: "trade",
      side: "AL",
      symbol: "THYAO",
      lots: 2,
    });
    const fail = simulationReducer(bought, {
      type: "trade",
      side: "SAT",
      symbol: "THYAO",
      lots: 3,
    });
    expect(fail.balance).toBe(bought.balance);
    expect(fail.portfolio).toEqual(bought.portfolio);
    const next = simulationReducer(bought, { type: "next" });
    expect(next.day).toBe(2);
    expect(next.balance).toBe(bought.balance);
    expect(simulationReducer(next, { type: "reset" })).toEqual(start);
  });
});
describe("TRY portfolio boundary and comparison horizons", () => {
  it("rejects new global positions without deleting an existing legacy position", () => {
    const { stores, storage } = memory();
    storage.setItem(
      DATA_KEYS.portfolio,
      JSON.stringify([{ symbol: "AAPL", lots: 1, avgPrice: 100 }]),
    );
    stores.portfolio.reload();
    expect(
      stores.portfolio.add({ symbol: "AAPL", lots: 2, avgPrice: 100 }),
    ).toBe(false);
    expect(stores.portfolio.getSnapshot().data).toEqual([
      { symbol: "AAPL", lots: 1, avgPrice: 100 },
    ]);
  });
  it("does not enable TL valuation for USD, an unknown currency, or unsupported legacy symbols", () => {
    expect(
      canValueTryPortfolio([{ symbol: "THYAO" }], { THYAO: quote("USD") }),
    ).toBe(false);
    expect(
      canValueTryPortfolio([{ symbol: "THYAO" }], { THYAO: quote("") }),
    ).toBe(false);
    expect(canValueTryPortfolio([{ symbol: "AAPL" }], { AAPL: quote() })).toBe(
      false,
    );
    expect(
      canValueTryPortfolio([{ symbol: "THYAO" }], { THYAO: quote() }),
    ).toBe(true);
  });
  it("requires six closing prices for five sessions and 22 for 21 sessions", () => {
    const history = [100, 101, 102, 103, 104, 110].map((close) => ({ close }));
    expect(sessionReturn(history, 5)).toBeCloseTo(10);
    expect(sessionReturn(history.slice(1), 5)).toBeNull();
    expect(sessionReturn([], 1)).toBeNull();
    expect(sessionReturn([{ close: 0 }, { close: 100 }], 1)).toBeNull();
    expect(sessionReturn(history, 21)).toBeNull();
    expect(
      sessionReturn(
        Array.from({ length: 22 }, (_, i) => ({ close: 100 + i })),
        21,
      ),
    ).toBeCloseTo(21);
  });

  it("computes decimal price returns without binary floating-point drift", () => {
    expect(sessionReturn([{ close: 0.3 }, { close: 0.33 }], 1)).toBe(10);
    expect(sessionReturn([{ close: 100 }, { close: 150 }], 1)).toBe(50);
    expect(sessionReturn([{ close: 10 }, { close: 9.99 }], 1)).toBe(-0.1);
    expect(sessionReturn([{ close: 9.99 }, { close: 10.01 }], 1)).toBeCloseTo(
      0.2002002,
      7,
    );
  });

  it("formats volume without losing small lots or inventing unavailable values", () => {
    expect(formatShareVolume(400_000)).toBe("400.000 lot");
    expect(formatShareVolume(4_800_000)).toBe("4,8 milyon");
    expect(formatShareVolume(4_950_000)).toBe("5 milyon");
    expect(formatShareVolume(0)).toBe("0 lot");
    expect(formatShareVolume(null)).toBe("—");
    expect(formatShareVolume(-1)).toBe("—");
  });
});
describe("persistent alarm event claims", () => {
  it("claims once across reloads, preserves cooldown across new quotes, and separates alarm IDs", () => {
    const { stores, storage } = memory();
    const event = {
      alarmId: "alarm-1",
      symbol: "THYAO",
      type: "above" as const,
      targetPrice: 100,
      triggeredPrice: 150,
      quoteAsOf: "2026-11-13T10:00:00Z",
      triggeredAt: "2026-11-13T10:01:00Z",
    };
    expect(stores.alarmHistory.claim(event)).toBe(true);
    const reloaded = createLocalDataStores(() => storage);
    expect(
      reloaded.alarmHistory.claim({
        ...event,
        triggeredAt: "2026-11-13T11:01:00Z",
      }),
    ).toBe(false);
    expect(
      reloaded.alarmHistory.claim({
        ...event,
        quoteAsOf: "2026-11-13T10:10:00Z",
        triggeredAt: "2026-11-13T10:11:00Z",
      }),
    ).toBe(false);
    expect(reloaded.alarmHistory.claim({ ...event, alarmId: "alarm-2" })).toBe(
      true,
    );
  });
  it("migrates legacy claims and does not re-deliver after clearing history", () => {
    const { storage } = memory();
    const event = {
      alarmId: "alarm-legacy", symbol: "THYAO", type: "above" as const,
      targetPrice: 100, triggeredPrice: 105,
      quoteAsOf: "2026-11-13T10:00:00Z", triggeredAt: "2026-11-13T10:01:00Z",
    };
    storage.setItem(DATA_KEYS.alarmHistory, JSON.stringify([{ ...event, id: "legacy" }]));
    const store = createLocalDataStores(() => storage).alarmHistory;
    expect(store.getSnapshot().data).toHaveLength(1);
    expect(store.clear()).toBe(true);
    const reloaded = createLocalDataStores(() => storage).alarmHistory;
    expect(reloaded.getSnapshot().data).toEqual([]);
    expect(reloaded.claim({ ...event, triggeredAt: "2026-11-13T11:00:00Z" })).toBe(false);
    expect(reloaded.claim({ ...event, quoteAsOf: "2026-11-13T09:00:00Z",
      triggeredAt: "2026-11-13T11:00:00Z" })).toBe(false);
    expect(reloaded.claim({ ...event, quoteAsOf: "2026-11-13T11:00:00Z",
      triggeredAt: "2026-11-13T11:01:00Z" })).toBe(true);
  });

  it("does not claim success when persistence fails", () => {
    const stores = createLocalDataStores(() => ({
      getItem: () => null,
      setItem: () => {
        throw Error("quota");
      },
    }));
    expect(
      stores.alarmHistory.claim({
        alarmId: "a",
        symbol: "THYAO",
        type: "above",
        targetPrice: 100,
        triggeredPrice: 150,
        quoteAsOf: "2026-11-13T10:00:00Z",
        triggeredAt: "2026-11-13T10:01:00Z",
      }),
    ).toBe(false);
  });
  it("rejects stale, future, missing and foreign currency quotes", () => {
    const now = Date.parse("2026-11-13T11:00:00Z");
    const alarm = {
      id: "a",
      symbol: "THYAO",
      type: "above" as const,
      targetPrice: 100,
      active: true,
      createdAt: "2026-11-13T09:00:00Z",
    };
    expect(alarmEvent(alarm, quote(), now)?.quoteAsOf).toBe(
      "2026-11-13T10:00:00Z",
    );
    expect(alarmEvent({ ...alarm, createdAt: "2026-11-13T10:01:00Z" }, quote(), now)).toBeNull();
    expect(alarmEvent(alarm, { ...quote(), price: 100,
      decimalText: { regularMarketPrice: "99.99999999999999999" } }, now)).toBeNull();
    for (const q of [
      undefined,
      quote("USD"),
      quote("TRY", "2026-11-10T00:00:00Z"),
      quote("TRY", "2026-11-14T00:00:00Z"),
    ]) {
      expect(alarmEvent(alarm, q, now)).toBeNull();
      expect(alarmQuoteIssue(q, now)).toBeTruthy();
    }
  });
  it("compares alarm thresholds with their persisted decimal text", () => {
    const now = Date.parse("2026-11-13T11:00:00Z");
    const alarm = {
      id: "precise", symbol: "THYAO", type: "above" as const,
      targetPrice: 100, targetPriceText: "100.000000000001", active: true,
      createdAt: "2026-11-13T09:00:00Z",
    };
    expect(alarmEvent(alarm, {
      ...quote(), price: 100,
      decimalText: { regularMarketPrice: "100.000000000000" },
    }, now)).toBeNull();
    expect(alarmEvent(alarm, {
      ...quote(), price: 100,
      decimalText: { regularMarketPrice: "100.000000000001" },
    }, now)).toMatchObject({ targetPriceText: alarm.targetPriceText, triggeredPriceText: "100.000000000001" });
  });
});
