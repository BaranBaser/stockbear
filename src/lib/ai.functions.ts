import { createServerFn } from "@tanstack/react-start";
import { SECTOR_MAP } from "./market-data";

import { z } from "zod";
import {
  createYahooClient,
  parseQuote,
  parseHistory,
  collectQuotes,
  stockInput,
  historyInput,
  batchInput,
  type MarketQuote,
} from "./market-feed";

const yfFetch = createYahooClient();
const parseMeta = parseQuote;

// ─── Market Indexes ─────────────────────────────────────────────────────────

type IndexData = {
  source: "Yahoo Finance";
  asOf: string;
  fetchedAt: string;
  name: string;
  symbol: string;
  value: number;
  change: number;
  changePercent: number;
  prevClose: number;
  high: number | null;
  low: number | null;
};

const INDEX_SYMBOLS: { name: string; symbol: string }[] = [
  { name: "BIST 100", symbol: "XU100.IS" },
  { name: "S&P 500", symbol: "^GSPC" },
  { name: "NASDAQ", symbol: "^IXIC" },
  { name: "DOLAR/TL", symbol: "USDTRY=X" },
  { name: "ALTIN", symbol: "GC=F" },
  { name: "EUR/TRY", symbol: "EURTRY=X" },
];

export const fetchIndexes = createServerFn({ method: "GET" })
  .validator(() => ({}))
  .handler(async () => {
    const results = await Promise.allSettled(
      INDEX_SYMBOLS.map(async (idx) => {
        const result = await yfFetch(idx.symbol);
        const meta = parseMeta(result);
        if (!meta) return null;
        const change = meta.price - meta.prevClose;
        const changePercent = meta.prevClose
          ? (change / meta.prevClose) * 100
          : 0;
        return {
          source: meta.source,
          asOf: meta.asOf,
          fetchedAt: meta.fetchedAt,
          name: idx.name,
          symbol: idx.symbol,
          value: meta.price,
          change,
          changePercent,
          prevClose: meta.prevClose,
          high: meta.high,
          low: meta.low,
        } satisfies IndexData;
      }),
    );
    const indexes = results
      .filter(
        (r): r is PromiseFulfilledResult<IndexData | null> =>
          r.status === "fulfilled",
      )
      .map((r) => r.value)
      .filter(Boolean) as IndexData[];
    if (!indexes.length) throw new Error("Endeks verisi alınamadı.");
    return indexes;
  });

// ─── BIST Stocks (Genişletilmiş) ───────────────────────────────────────────

export type StockData = MarketQuote & { sector: string };

import { BIST_SYMBOLS, GLOBAL_SYMBOLS } from "./instruments";
export { BIST_SYMBOLS, GLOBAL_SYMBOLS } from "./instruments";

function formatYfSymbol(sym: string): string {
  if (GLOBAL_SYMBOLS.includes(sym)) return sym;
  return sym.includes(".") ? sym : `${sym}.IS`;
}

export const fetchBistData = createServerFn({ method: "GET" })
  .validator((input: unknown) => batchInput.parse(input ?? {}))
  .handler(async ({ data }) => {
    const symbols =
      data.limit > 0 ? BIST_SYMBOLS.slice(0, data.limit) : BIST_SYMBOLS;
    return collectQuotes(symbols, async (symbol): Promise<StockData> => {
      const quote = parseMeta(
        await yfFetch(formatYfSymbol(symbol)),
        formatYfSymbol(symbol),
      );
      return { ...quote, symbol, sector: SECTOR_MAP[symbol] || "Diğer" };
    });
  });

export const fetchSingleStock = createServerFn({ method: "GET" })
  .validator((input: unknown) => stockInput.parse(input ?? {}))
  .handler(async ({ data }) => {
    const symbol = formatYfSymbol(data.symbol);
    return parseMeta(await yfFetch(symbol), symbol);
  });

export const fetchStockHistory = createServerFn({ method: "GET" })
  .validator((input: unknown) => historyInput.parse(input ?? {}))
  .handler(async ({ data }) => {
    const index = INDEX_SYMBOLS.find(({ symbol }) => symbol === data.symbol);
    return parseHistory(await yfFetch(index?.symbol ?? formatYfSymbol(data.symbol), data.range));
  });

import { loadNews, loadCalendar } from "./content-feed";
import { createResourceLoader, fetchJson } from "./http";
import { scanPage } from "./technical-scan";
const newsLoader = createResourceLoader(async (key: string) => {
  const feed = await loadNews(key);
  if (feed.status === "error") throw new Error(feed.error!);
  return feed;
}, 60_000);
const calendarLoader = createResourceLoader(async () => {
  const feed = await loadCalendar();
  if (feed.status === "error") throw new Error(feed.error!);
  return feed;
}, 300_000);
export const fetchNews = createServerFn({ method: "GET" })
  .validator((input: unknown) =>
    z.object({ symbol: stockInput.shape.symbol.unwrap().optional() }).parse(input ?? {}),
  )
  .handler(({ data }) => newsLoader(data.symbol ?? ""));
export const fetchCalendar = createServerFn({ method: "GET" })
  .validator(() => ({}))
  .handler(() => calendarLoader("week"));

// ─── AI Engine Integration ──────────────────────────────────────────────────

import { runAIEngine, runSimpleTechnicalEngine } from "./ml.engine";

// Fetch history and run ML engine for a single stock
export const fetchSingleAiAnalysis = createServerFn({ method: "GET" })
  .validator((input: unknown) =>
    stockInput
      .extend({ dataCount: z.number().int().min(50).max(1250).default(252) })
      .parse(input ?? {}),
  )
  .handler(async ({ data }) => {
    const chart = await yfFetch(formatYfSymbol(data.symbol), "5y");
    const history = parseHistory(chart);
    const analysis = await runAIEngine(
      history,
      data.symbol,
      data.dataCount,
      parseMeta(chart).currency,
    );
    return { symbol: data.symbol, analysis };
  });

// Fetch history and run Simple Technical Engine for all symbols (AL/SAT only)
// Uses v8 chart API with concurrency-limited parallel fetches
const scanInput = z.object({
  offset: z
    .number()
    .int()
    .nonnegative()
    .max(BIST_SYMBOLS.length + GLOBAL_SYMBOLS.length)
    .default(0),
  limit: z.number().int().min(1).max(40).default(20),
});
const scanLoader = createResourceLoader(async (key: string) => {
  const { offset, limit } = scanInput.parse(JSON.parse(key));
  const universe = [...BIST_SYMBOLS.map((s) => `${s}.IS`), ...GLOBAL_SYMBOLS];
  return scanPage(
    universe,
    async (fullSymbol) => {
      const chart = await yfFetch(fullSymbol, "3mo");
      const history = parseHistory(chart);
      if (history.length < 50) throw new Error("Yeterli geçmiş yok.");
      const symbol = fullSymbol.replace(/\.IS$/, "");
      const analysis = runSimpleTechnicalEngine(history, symbol);
      return analysis.decision === "AL" || analysis.decision === "SAT"
        ? { symbol, currency: parseMeta(chart).currency, analysis }
        : null;
    },
    offset,
    limit,
  );
}, 60_000);
export const fetchTechnicalSignals = createServerFn({ method: "GET" })
  .validator((input: unknown) => scanInput.parse(input ?? {}))
  .handler(({ data }) => scanLoader(JSON.stringify(data)));

// ─── Kronos Foundation Model Prediction ─────────────────────────────────────

const kronosInput = stockInput.extend({
  predDays: z.number().int().min(1).max(120).default(14),
});
const kronosLoader = createResourceLoader(
  async (key: string) => {
    const data = kronosInput.parse(JSON.parse(key));
    try {
      const yfSym = formatYfSymbol(data.symbol);
      const KRONOS_API =
        "https://demolifted-kronos-market-forecast.hf.space/api/predict";

      const json = (await fetchJson(
        KRONOS_API,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: "yahoo",
            symbol: yfSym,
            interval: "1d",
            horizon: data.predDays,
            model: "small", // "small" model is faster
          }),
        },
        25_000,
      )) as { forecast?: { candles?: unknown } };

      // json format: { context: [...], forecast: { candles: [...], p10: [...], p90: [...] } }
      if (!json.forecast || !json.forecast.candles) {
        return {
          symbol: data.symbol,
          error: "Beklenmeyen API yanıtı",
          predictions: [],
        };
      }

      const candles = z
        .array(
          z.object({
            time: z.number().finite(),
            open: z.number().finite().positive(),
            high: z.number().finite().positive(),
            low: z.number().finite().positive(),
            close: z.number().finite().positive(),
          }),
        )
        .parse(json.forecast.candles);

      const predictions = candles.map((c) => ({
        timestamp: new Date(c.time * 1000).toISOString(),
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }));

      return {
        symbol: data.symbol,
        model: "Kronos-small",
        predictions,
      };
    } catch (e) {
      const errorMsg = e instanceof Error ? e.message : String(e);
      console.warn("[Kronos] fetchKronosPrediction hatası:", errorMsg);
      return { symbol: data.symbol, error: errorMsg, predictions: [] };
    }
  },
  30_000,
  100,
);
export const fetchKronosPrediction = createServerFn({ method: "GET" })
  .validator((input: unknown) => kronosInput.parse(input ?? {}))
  .handler(({ data }) => kronosLoader(JSON.stringify(data)));
