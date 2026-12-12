import { beforeEach, describe, expect, it, vi } from "vitest";

const { provider } = vi.hoisted(() => ({ provider: vi.fn() }));

// Execute the actual validators and handlers without an HTTP transport.
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate = (input: unknown): unknown => input;
    const builder = {
      validator: (fn: typeof validate) => {
        validate = fn;
        return builder;
      },
      handler:
        (fn: (args: { data: unknown }) => unknown) =>
        (options: { data?: unknown } = {}) =>
          fn({ data: validate(options.data) }),
    };
    return builder;
  },
}));
vi.mock("../market-feed", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../market-feed")>();
  return { ...actual, createYahooClient: () => provider };
});

import {
  BIST_SYMBOLS,
  fetchBistData,
  fetchIndexes,
  fetchSingleStock,
  fetchStockHistory,
  fetchSingleAiAnalysis,
  parseKronosForecast,
  validateKronosInstrument,
} from "../ai.functions";
const chart = (symbol: string) => ({
  meta: {
    symbol,
    regularMarketPrice: 100,
    previousClose: 100,
    regularMarketTime: 1780000000,
  },
  timestamp: [1780000000],
  indicators: {
    quote: [{ open: [99], high: [101], low: [98], close: [100], volume: [0] }],
  },
});

beforeEach(() => {
  provider.mockReset();
  provider.mockImplementation(async (symbol) => chart(symbol));
});

describe("market server functions", () => {
  it("validates MGROS, THYAO and KTLEV quote, history and analysis through synthetic fixtures", async () => {
    const symbols = ["MGROS", "THYAO", "KTLEV"];
    const closes = Array.from({ length: 60 }, (_, index) => 100 + index * 0.25);
    provider.mockImplementation(async (providerSymbol: string) => {
      const base = chart(providerSymbol);
      return {
        ...base,
        meta: { ...base.meta, currency: "TRY" },
        timestamp: closes.map((_, index) => 1770000000 + index * 86_400),
        indicators: { quote: [{
          open: closes,
          close: closes,
          high: closes.map((close) => close + 2),
          low: closes.map((close) => close - 2),
          volume: closes.map(() => 1000),
        }] },
      };
    });
    for (const symbol of symbols) {
      const quote = await fetchSingleStock({ data: { symbol } });
      const history = await fetchStockHistory({ data: { symbol, range: "3mo" } });
      const analysis = await fetchSingleAiAnalysis({ data: { symbol, dataCount: 50 } });
      expect(quote.currency).toBe("TRY");
      expect(history).toHaveLength(60);
      expect(analysis.symbol).toBe(symbol);
      expect(analysis.analysis.currentPrice).toBe(closes.at(-1));
      expect(analysis.analysis.asOf).toBe(history.at(-1)!.date);
    }
  });

  it("runs the first 50 BIST quote requests through the synthetic provider fixture", async () => {
    provider.mockImplementation(async (providerSymbol: string) => ({
      ...chart(providerSymbol),
      meta: { ...chart(providerSymbol).meta, currency: "TRY" },
    }));
    const result = await fetchBistData({ data: { limit: 50 } });
    expect(result.requestedCount).toBe(50);
    expect(result.stocks.length + result.unavailableSymbols.length).toBe(50);
    expect(result.stocks.map((quote) => quote.symbol)).toEqual(BIST_SYMBOLS.slice(0, 50));
    expect(result.stocks.every((quote) => quote.currency === "TRY")).toBe(true);
    expect(result.source).toBe("Yahoo Finance");
  });

  it("validates Kronos output horizon, future target sequence, and OHLC geometry", () => {
    const base = Date.parse("2026-12-10T12:00:00Z");
    const forecast = [1, 2].map((day) => ({
      time: (base + day * 86_400_000) / 1000,
      open: 100,
      high: 102,
      low: 99,
      close: 101,
    }));
    expect(parseKronosForecast(forecast, 2, base)).toHaveLength(2);
    expect(() => parseKronosForecast(forecast.slice(0, 1), 2, base)).toThrow("ufku");
    expect(() => parseKronosForecast([...forecast].reverse(), 2, base)).toThrow("sırasız");
    expect(() => parseKronosForecast([{ ...forecast[0], low: 103 }, forecast[1]], 2, base)).toThrow("geçersiz");
  });
  it("requires matching Kronos instrument and currency metadata", () => {
    expect(() => validateKronosInstrument({ symbol: "MGROS.IS", currency: "TRY" }, "MGROS")).not.toThrow();
    expect(() => validateKronosInstrument(undefined, "MGROS")).toThrow("sembolü eksik");
    expect(() => validateKronosInstrument({ symbol: "THYAO.IS", currency: "TRY" }, "MGROS")).toThrow("eşleşmiyor");
    expect(() => validateKronosInstrument({ symbol: "MGROS.IS" }, "MGROS")).toThrow("para birimi eksik");
    expect(() => validateKronosInstrument({ symbol: "MGROS.IS", currency: "USD" }, "MGROS")).toThrow("TRY değil");
  });
  it("passes actual candle ranges and provider currency into the AI engine", async () => {
    const closes = Array.from({ length: 80 }, (_, i) => 100 + i / 10);
    provider.mockResolvedValue({
      ...chart("AAPL"),
      meta: { ...chart("AAPL").meta, currency: "USD" },
      timestamp: closes.map((_, i) => 1770000000 + i * 86400),
      indicators: {
        quote: [
          {
            open: closes,
            close: closes,
            high: closes.map((c) => c + 8),
            low: closes.map((c) => c - 7),
            volume: closes.map(() => 1000),
          },
        ],
      },
    });
    const result = await fetchSingleAiAnalysis({
      data: { symbol: "AAPL", dataCount: 60 },
    });
    expect(result.analysis.currency).toBe("USD");
    expect(result.analysis.ruleVersion).toBe("baseline-v1");
    expect(result.analysis.asOf).toBe(new Date((1770000000 + 79 * 86400) * 1000).toISOString());
    expect(result.analysis.indicators.atr).toBeCloseTo(15, 8);
    provider.mockRejectedValue(new Error("offline"));
    await expect(
      fetchSingleAiAnalysis({ data: { symbol: "AAPL" } }),
    ).rejects.toThrow();
  });
  it("applies the requested limit before issuing provider requests", async () => {
    const result = await fetchBistData({ data: { limit: 2 } });
    expect(provider.mock.calls.map(([symbol]) => symbol)).toEqual(
      BIST_SYMBOLS.slice(0, 2).map((s) => `${s}.IS`),
    );
    expect(result.requestedCount).toBe(2);
    expect(result.stocks).toHaveLength(2);
  });

  it("reports incomplete batches and rejects an entirely unavailable provider", async () => {
    provider.mockImplementation(async (symbol) => {
      if (symbol === `${BIST_SYMBOLS[0]}.IS`) throw new Error("offline");
      return chart(symbol);
    });
    const result = await fetchBistData({ data: { limit: 2 } });
    expect(result.unavailableSymbols).toEqual([BIST_SYMBOLS[0]]);
    expect(result.stocks).toHaveLength(1);
    provider.mockRejectedValue(new Error("offline"));
    await expect(fetchBistData({ data: { limit: 2 } })).rejects.toThrow();
  });

  it("keeps valid symbols and does not substitute another stock on failure", async () => {
    const quote = await fetchSingleStock({ data: { symbol: " thyao " } });
    expect(quote.symbol).toBe("THYAO.IS");
    expect(quote.changePercent).toBe(0);
    provider.mockRejectedValue(new Error("unknown stock"));
    await expect(
      fetchSingleStock({ data: { symbol: "UNKNOWN" } }),
    ).rejects.toThrow();
  });

  it("does not hide history failures as successful empty data", async () => {
    expect(
      await fetchStockHistory({ data: { symbol: "THYAO", range: "3mo" } }),
    ).toHaveLength(1);
    provider.mockRejectedValue(new Error("timeout"));
    await expect(
      fetchStockHistory({ data: { symbol: "THYAO" } }),
    ).rejects.toThrow();
  });

  it("passes the requested intraday interval independently from the history range", async () => {
    await fetchStockHistory({ data: { symbol: "MGROS", range: "1d", interval: "5m" } });
    expect(provider).toHaveBeenCalledWith("MGROS.IS", "1d", "5m", "history");
  });

  it("retains all six market identities when index quotes fail independently", async () => {
    provider.mockImplementation(async (symbol: string) => {
      if (symbol === "^IXIC") throw new Error("rate limited");
      return chart(symbol);
    });
    const tiles = await fetchIndexes({});
    expect(tiles.map(({ symbol }) => symbol)).toEqual(["XU100.IS", "^GSPC", "^IXIC", "USDTRY=X", "GC=F", "EURTRY=X"]);
    expect(tiles[2]).toMatchObject({ symbol: "^IXIC", quote: null });
    expect(tiles[4]).toMatchObject({ symbol: "GC=F", unit: "USD/troy oz", quote: { value: 100 } });
    provider.mockReset();
    provider.mockImplementation(async (symbol) => chart(symbol));
    for (const { symbol } of tiles) {
      expect((await fetchSingleStock({ data: { symbol } })).symbol).toEqual(symbol);
    }
    expect(provider.mock.calls).toEqual(tiles.map(({ symbol }) => [symbol]));
  });

  it("requests market card history with the provider's exact index, FX and commodity symbols", async () => {
    const symbols = [
      "XU100.IS",
      "^GSPC",
      "^IXIC",
      "USDTRY=X",
      "GC=F",
      "EURTRY=X",
    ];
    await Promise.all(
      symbols.map((symbol) =>
        fetchStockHistory({ data: { symbol, range: "1mo" } }),
      ),
    );
    expect(provider.mock.calls).toEqual(
      symbols.map((symbol) => [symbol, "1mo", "1d", "history"]),
    );
  });
});
