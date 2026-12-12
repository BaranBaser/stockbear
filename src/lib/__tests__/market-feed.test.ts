import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createYahooClient,
  parseQuote,
  parseHistory,
  collectQuotes,
  retainPreviousQuotes,
  stockInput,
  historyInput,
  batchInput,
} from "../market-feed";

const chart = (symbol = "THYAO.IS") => ({
  meta: {
    symbol,
    regularMarketPrice: 100,
    previousClose: 100,
    chartPreviousClose: 90,
    regularMarketTime: 1780000000,
    regularMarketVolume: 0,
  },
  timestamp: [1779900000, 1780000000],
  indicators: {
    quote: [
      {
        open: [99, 100],
        high: [102, 104],
        low: [98, 99],
        close: [100, 103],
        volume: [0, 250],
      },
    ],
  },
});

afterEach(() => {
  vi.useRealTimers();
});

describe("market feed", () => {
  it("preserves the provider currency and never labels unknown currencies as TRY", () => {
    const usd = {
      ...chart("AAPL"),
      meta: { ...chart("AAPL").meta, currency: "USD" },
    };
    expect(parseQuote(usd, "AAPL").currency).toBe("USD");
    expect(parseQuote(chart(), "THYAO.IS").currency).toBe("—");
  });
  it("preserves fast quotes while enforcing a hard scan budget and marking the rest unavailable", async () => {
    vi.useFakeTimers();
    const load = vi.fn((symbol: string) =>
      symbol === "A"
        ? Promise.resolve({ ...parseQuote(chart(), "THYAO.IS"), symbol })
        : new Promise<never>(() => {}),
    );
    const pending = collectQuotes(["A", "B", "C"], load, 1, 50);
    await vi.advanceTimersByTimeAsync(51);
    const result = await pending;
    expect(load).toHaveBeenCalledTimes(2);
    expect(result.stocks.map((q) => q.symbol)).toEqual(["A"]);
    expect(result.unavailableSymbols).toEqual(["B", "C"]);
    expect(result.requestedCount).toBe(3);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("keeps the last successful quote and original timestamp during partial refresh", () => {
    const old = { ...parseQuote(chart(), "THYAO.IS"), symbol: "THYAO" };
    const next = { ...old, symbol: "AKBNK", price: 60 };
    const result = retainPreviousQuotes(
      { stocks: [next], unavailableSymbols: ["THYAO"] },
      { stocks: [old] },
    );
    expect(result.stocks).toEqual([next, old]);
    expect(result.stocks[1].asOf).toBe(old.asOf);
    expect(result.unavailableSymbols).toEqual(["THYAO"]);
    expect(
      retainPreviousQuotes(
        { stocks: [next], unavailableSymbols: [] },
        { stocks: [old] },
      ).stocks,
    ).toEqual([next]);
  });
  it("preserves zero changes and volume, and the provider timestamp", () => {
    const quote = parseQuote(chart(), "THYAO.IS");
    expect(quote.price).toBe(100);
    expect(quote.changePercent).toBe(0);
    expect(quote.volume).toBe(0);
    expect(quote.asOf).toBe(new Date(1780000000 * 1000).toISOString());
    expect(quote.source).toBe("Yahoo Finance");
  });

  it("rejects mismatched symbols, invalid prices and missing timestamps", () => {
    expect(() => parseQuote(chart("AKBNK.IS"), "THYAO.IS")).toThrow();
    for (const price of [0, -1, NaN, Infinity, "100", null]) {
      expect(() =>
        parseQuote(
          { ...chart(), meta: { ...chart().meta, regularMarketPrice: price } },
          "THYAO.IS",
        ),
      ).toThrow();
    }
    expect(() =>
      parseQuote(
        { meta: { symbol: "THYAO.IS", regularMarketPrice: 100 } },
        "THYAO.IS",
      ),
    ).toThrow();
  });

  it("rejects future quote timestamps and excludes future history candles", () => {
    const future = Math.ceil(Date.now() / 1000) + 60;
    const futureQuote = {
      ...chart(),
      meta: { ...chart().meta, regularMarketTime: future },
    };
    expect(() => parseQuote(futureQuote, "THYAO.IS")).toThrow(
      "gelecekte",
    );

    const futureHistory = {
      ...chart(),
      timestamp: [1779900000, future],
      indicators: {
        quote: [
          {
            open: [99, 100],
            high: [102, 104],
            low: [98, 99],
            close: [100, 103],
            volume: [10, 20],
          },
        ],
      },
    };
    expect(parseHistory(futureHistory)).toHaveLength(1);
  });

  it("does not backfill missing candles with future prices or fabricate OHLC", () => {
    const value = chart();
    value.indicators.quote[0].close[0] = NaN;
    expect(parseHistory(value)).toMatchObject([
      {
        date: new Date(1780000000 * 1000).toISOString(),
        open: 100,
        high: 104,
        low: 99,
        close: 103,
        volume: 250,
      },
    ]);
    value.indicators.quote[0].high[1] = 90;
    expect(() => parseHistory(value)).toThrow();
  });

  it("marks the provider's current session candle as partial when its period is still open", () => {
    const value = chart() as ReturnType<typeof chart> & {
      meta: { currentTradingPeriod?: { regular: { start: number; end: number } } };
    };
    const now = Math.floor(Date.now() / 1000);
    value.timestamp = [now];
    value.meta.currentTradingPeriod = { regular: { start: now - 60, end: now + 3600 } };
    expect(parseHistory(value).at(-1)?.partial).toBe(true);
    value.meta.currentTradingPeriod.regular.end = now - 1;
    expect(Boolean(parseHistory(value).at(-1)?.partial)).toBe(false);
  });

  it("reports partial failures and never returns fake zero quotes", async () => {
    const result = await collectQuotes(
      ["THYAO", "BAD"],
      async (symbol) => {
        if (symbol === "BAD") throw new Error("offline");
        return { ...parseQuote(chart(), "THYAO.IS"), symbol };
      },
      1,
    );
    expect(result.stocks.map((q) => q.symbol)).toEqual(["THYAO"]);
    expect(result.unavailableSymbols).toEqual(["BAD"]);
    expect(result.requestedCount).toBe(2);
    await expect(
      collectQuotes(["BAD"], async () => {
        throw new Error("offline");
      }),
    ).rejects.toThrow();
  });

  it("limits concurrency and retains requested order", async () => {
    let active = 0;
    let peak = 0;
    const result = await collectQuotes(
      ["A", "B", "C", "D"],
      async (symbol) => {
        active++;
        peak = Math.max(peak, active);
        await new Promise((resolve) => setTimeout(resolve, 1));
        active--;
        return { ...parseQuote(chart(), "THYAO.IS"), symbol };
      },
      2,
    );
    expect(peak).toBe(2);
    expect(result.stocks.map((q) => q.symbol)).toEqual(["A", "B", "C", "D"]);
  });

  it("deduplicates concurrent requests and caches successful responses only", async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(JSON.stringify({ chart: { result: [chart()] } })),
    );
    const client = createYahooClient(fetcher);
    await Promise.all([client("THYAO.IS"), client("THYAO.IS")]);
    await client("THYAO.IS");
    expect(fetcher).toHaveBeenCalledTimes(1);
    const failing = vi.fn(
      async () => new Response("rate limited", { status: 429 }),
    );
    const failedClient = createYahooClient(failing);
    await expect(failedClient("THYAO.IS")).rejects.toThrow();
    await expect(failedClient("THYAO.IS")).rejects.toThrow();
    expect(failing).toHaveBeenCalledTimes(2);
  });

  it("uses valid history without current quote metadata and keeps the caches independent", async () => {
    const { meta: _meta, ...history } = chart();
    const fetcher = vi.fn(async () => Response.json({ chart: { result: [history] } }));
    const client = createYahooClient(fetcher);
    await expect(client("THYAO.IS")).rejects.toThrow();
    const result = await client("THYAO.IS", "1d", "1d", "history");
    expect(parseHistory(result).map((bar) => bar.close)).toEqual([100, 103]);
    await client("THYAO.IS", "1d", "1d", "history");
    expect(fetcher).toHaveBeenCalledTimes(2);
    await expect(client("THYAO.IS")).rejects.toThrow();
  });

  it("rejects known wrong BIST currencies and explicit history identity mismatches", async () => {
    const base = chart();
    const wrongCurrency = { ...base, meta: { ...base.meta, currency: "USD" } };
    expect(() => parseQuote(wrongCurrency, "THYAO.IS")).toThrow("TRY değil");
    for (const result of [wrongCurrency, chart("AKBNK.IS")]) {
      const client = createYahooClient(async () => Response.json({ chart: { result: [result] } }));
      await expect(client("THYAO.IS", "1d", "1d", "history")).rejects.toThrow();
    }
  });

  it("preserves observation and original fetch timestamps for a cached HTTP 200", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
    const load = createYahooClient(async () => Response.json({ chart: { result: [chart()] } }));
    const first = parseQuote(await load("THYAO.IS"));
    await vi.advanceTimersByTimeAsync(30_000);
    const second = parseQuote(await load("THYAO.IS"));
    expect(first.fetchedAt).toBe("2026-12-10T12:00:00.000Z");
    expect(first.asOf).toBe(new Date(chart().meta.regularMarketTime * 1000).toISOString());
    expect(second).toEqual(first);
  });

  it("preserves exact JSON tokens even when JavaScript numbers coincide", async () => {
    const body = JSON.stringify({ chart: { result: [chart()] } })
      .replace('"regularMarketPrice":100', '"regularMarketPrice":100.00000000000000001')
      .replace('"previousClose":100', '"previousClose":100.0000')
      .replace('"open":[99,100]', '"open":[99.0000,100.00000000000000001]')
      .replace('"volume":[0,250]', '"volume":[0,null]');
    const client = createYahooClient(async () => new Response(body));
    const quote = parseQuote(await client("THYAO.IS"));
    expect(quote.price).toBe(100);
    expect(quote.decimalText?.regularMarketPrice).toBe("100.00000000000000001");
    expect(quote.decimalText?.previousClose).toBe("100.0000");
    expect(quote.change).toBe(0.00000000000000001);
    const bars = parseHistory(await client("THYAO.IS", "1d", "1d", "history"));
    expect(bars[0]).toMatchObject({ decimalText: { open: "99.0000", volume: "0" } });
    expect(bars[1]).toMatchObject({ decimalText: { open: "100.00000000000000001" }, volumeMissing: true });
    expect(bars[0].volumeMissing).toBeUndefined();
  });

  it("expires cached data and keeps history ranges separate", async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(
      async () =>
        new Response(JSON.stringify({ chart: { result: [chart()] } })),
    );
    const client = createYahooClient(fetcher);
    await client("THYAO.IS");
    await client("THYAO.IS", "3mo");
    expect(fetcher).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(60001);
    await client("THYAO.IS");
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("aborts timed out requests and does not cache failure", async () => {
    vi.useFakeTimers();
    const client = createYahooClient(
      vi.fn(
        (_url, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener(
              "abort",
              () => reject(new Error("timeout")),
              { once: true },
            );
          }),
      ),
      50,
    );
    const assertion = expect(client("THYAO.IS")).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(51);
    await assertion;
    expect(vi.getTimerCount()).toBe(0);
  });

  it("rejects malformed JSON and missing provider results", async () => {
    for (const body of [
      "invalid json",
      JSON.stringify({ chart: { result: null } }),
      JSON.stringify({ chart: { result: [{ meta: {} }] } }),
    ]) {
      await expect(
        createYahooClient(async () => new Response(body))("THYAO.IS"),
      ).rejects.toThrow();
    }
  });

  it("validates symbols, ranges and limits instead of silently replacing inputs", () => {
    expect(stockInput.parse({ symbol: " thyao " }).symbol).toBe("THYAO");
    expect(() => stockInput.parse({ symbol: "" })).toThrow();
    expect(() => stockInput.parse({ symbol: "../THYAO" })).toThrow();
    expect(() => historyInput.parse({ range: "unbounded" })).toThrow();
    expect(historyInput.parse({ symbol: "THYAO", range: "1d", interval: "5m" })).toMatchObject({
      symbol: "THYAO",
      range: "1d",
      interval: "5m",
    });
    expect(() => historyInput.parse({ interval: "7m" })).toThrow();
    expect(() => batchInput.parse({ limit: -1 })).toThrow();
    expect(() => batchInput.parse({ limit: 1.5 })).toThrow();
  });
});
