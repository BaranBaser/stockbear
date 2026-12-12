import { createServerFn } from "@tanstack/react-start";
import { SECTOR_MAP } from "./market-data";

import { z } from "zod";
import {
  createYahooClient,
  parseQuote,
  parseHistory,
  readMarketCurrency,
  collectQuotes,
  stockInput,
  historyInput,
  batchInput,
  type MarketQuote,
} from "./market-feed";

const yfFetch = createYahooClient();
const parseMeta = parseQuote;

// ─── Market Indexes ─────────────────────────────────────────────────────────

export type IndexData = {
  source: "Yahoo Finance";
  asOf: string;
  fetchedAt: string;
  name: string;
  symbol: string;
  value: number;
  valueText?: string;
  unit: string;
  change: number;
  changePercent: number;
  prevClose: number;
  high: number;
  low: number;
};

const INDEX_SYMBOLS = [
  { name: "BIST 100", symbol: "XU100.IS", unit: "puan" },
  { name: "S&P 500", symbol: "^GSPC", unit: "puan" },
  { name: "NASDAQ", symbol: "^IXIC", unit: "puan" },
  { name: "DOLAR/TL", symbol: "USDTRY=X", unit: "TRY/USD" },
  { name: "Altın (COMEX)", symbol: "GC=F", unit: "USD/troy oz" },
  { name: "EUR/TRY", symbol: "EURTRY=X", unit: "TRY/EUR" },
];

export const fetchIndexes = createServerFn({ method: "GET" })
  .validator(() => ({}))
  .handler(async () => {
    const results = await Promise.allSettled(
      INDEX_SYMBOLS.map(async (idx) => {
        const result = await yfFetch(idx.symbol);
        const meta = parseMeta(result, idx.symbol);
        const { change, changePercent } = meta;
        return {
          source: meta.source,
          asOf: meta.asOf,
          fetchedAt: meta.fetchedAt,
          name: idx.name,
          symbol: idx.symbol,
          value: meta.price,
          valueText: meta.decimalText?.regularMarketPrice,
          unit: idx.unit,
          change,
          changePercent,
          prevClose: meta.prevClose,
          high: meta.high,
          low: meta.low,
        } as IndexData;
      }),
    );
    return INDEX_SYMBOLS.map((identity, index) => {
      const result = results[index];
      return { ...identity, quote: result.status === "fulfilled" ? result.value : null };
    });
  });

// ─── BIST Stocks (Genişletilmiş) ───────────────────────────────────────────

export type StockData = MarketQuote & { sector: string };

import { BIST_SYMBOLS, GLOBAL_SYMBOLS } from "./instruments";
export { BIST_SYMBOLS, GLOBAL_SYMBOLS } from "./instruments";

function formatYfSymbol(sym: string): string {
  if (GLOBAL_SYMBOLS.includes(sym) || INDEX_SYMBOLS.some(({ symbol }) => symbol === sym)) return sym;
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
    return parseHistory(await yfFetch(index?.symbol ?? formatYfSymbol(data.symbol), data.range, data.interval, "history"));
  });

import { loadNews, loadCalendar } from "./content-feed";
import { createResourceLoader, fetchJson } from "./http";
import { scanPage } from "./technical-scan";
import { bistCalendarDay } from "./bist-calendar";
import { verifiedBistSignalForSession } from "./historical-replay";
export const kronosEnabled = import.meta.env.VITE_KRONOS_ENABLED === "true";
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
    const fullSymbol = formatYfSymbol(data.symbol);
    const chart = await yfFetch(fullSymbol, "5y", "1d", "history");
    const history = parseHistory(chart);
    const analysis = await runAIEngine(
      history,
      data.symbol,
      data.dataCount,
      readMarketCurrency(chart.meta, fullSymbol),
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
      const chart = await yfFetch(fullSymbol, "3mo", "1d", "history");
      const history = parseHistory(chart);
      if (history.length < 50) throw new Error("Yeterli geçmiş yok.");
      const symbol = fullSymbol.replace(/\.IS$/, "");
      const analysis = runSimpleTechnicalEngine(history, symbol);
      return analysis.decision === "AL" || analysis.decision === "SAT"
        ? { symbol, currency: readMarketCurrency(chart.meta, fullSymbol), analysis: { ...analysis, currentPriceText: history.at(-1)?.decimalText?.close, asOf: history.at(-1)?.date } }
        : null;
    },
    offset,
    limit,
  );
}, 60_000);
export const fetchTechnicalSignals = createServerFn({ method: "GET" })
  .validator((input: unknown) => scanInput.parse(input ?? {}))
  .handler(({ data }) => scanLoader(JSON.stringify(data)));

const sessionSignalInput = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  offset: z.number().int().min(0).max(BIST_SYMBOLS.length).default(0),
});
export const fetchBistSessionSignals = createServerFn({ method: "GET" })
  .validator((input: unknown) => sessionSignalInput.parse(input ?? {}))
  .handler(async ({ data }) => {
    const calendar = bistCalendarDay(data.date);
    if (calendar.kind === "unverified") throw new Error(`Takvim kapsamı doğrulanmadı: ${data.date}.`);
    if (calendar.kind === "closed") throw new Error(`BIST seansı kapalı: ${data.date}.`);
    return scanPage(
      BIST_SYMBOLS,
      async (symbol) => {
        const chart = await yfFetch(formatYfSymbol(symbol), "1y", "1d", "history");
        const history = parseHistory(chart).filter((candle) => {
          const time = Date.parse(candle.date);
          return Number.isFinite(time) && new Date(time).toISOString().startsWith("2026-") && !candle.partial;
        });
        const replay = verifiedBistSignalForSession(history, symbol, data.date);
        return replay ? {
          symbol,
          currency: readMarketCurrency(chart.meta, formatYfSymbol(symbol)),
          analysis: {
            decision: replay.decision,
            rawScore: replay.score,
            currentPrice: Number(replay.originCloseText),
            currentPriceText: replay.originCloseText,
            explanation: replay.explanation,
            asOf: replay.sourceTimestamp,
            targetSessionDate: replay.targetSessionDate,
            targetCloseText: replay.targetCloseText,
            outcome: replay.outcome,
          },
        } : null;
      },
      data.offset,
      20,
      20_000,
    );
  });

// ─── Kronos Foundation Model Prediction ─────────────────────────────────────

const kronosInput = stockInput.extend({
  predDays: z.number().int().min(1).max(120).default(14),
});

export function parseKronosForecast(value: unknown, predDays: number, now = Date.now()) {
  const candles = z.array(z.object({
    time: z.number().finite(),
    open: z.number().finite().positive(),
    high: z.number().finite().positive(),
    low: z.number().finite().positive(),
    close: z.number().finite().positive(),
  })).parse(value);
  if (candles.length !== predDays) throw new Error("Kronos yanıt ufku istenen gün sayısıyla eşleşmiyor.");
  if (candles.some((candle, index) =>
    candle.time * 1000 <= now ||
    candle.time * 1000 > now + predDays * 2 * 86_400_000 ||
    (index > 0 && candle.time <= candles[index - 1].time) ||
    candle.low > Math.min(candle.open, candle.close) ||
    candle.high < Math.max(candle.open, candle.close) ||
    candle.low > candle.high,
  )) throw new Error("Kronos yanıtında vade dışı, sırasız veya geçersiz tahmin mumları var.");
  return candles.map((candle) => ({
    timestamp: new Date(candle.time * 1000).toISOString(),
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close,
  }));
}

export function validateKronosInstrument(
  meta: { symbol?: unknown; currency?: unknown } | undefined,
  requestedSymbol: string,
) {
  const responseSymbol = typeof meta?.symbol === "string" ? meta.symbol : "";
  const responseCurrency = typeof meta?.currency === "string" ? meta.currency : "";
  const expectedSymbol = formatYfSymbol(requestedSymbol);
  if (!responseSymbol || responseSymbol.toUpperCase() !== expectedSymbol.toUpperCase()) {
    throw new Error("Kronos yanıt sembolü eksik veya istekle eşleşmiyor.");
  }
  if (responseCurrency !== "TRY") {
    throw new Error("Kronos yanıt para birimi eksik veya TRY değil.");
  }
}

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
      )) as { forecast?: { candles?: unknown }; meta?: { symbol?: unknown; currency?: unknown } };

      validateKronosInstrument(json.meta, data.symbol);

      // json format: { context: [...], forecast: { candles: [...], p10: [...], p90: [...] } }
      if (!json.forecast || !json.forecast.candles) {
        return {
          symbol: data.symbol,
          error: "Beklenmeyen API yanıtı",
          predictions: [],
        };
      }

      const predictions = parseKronosForecast(json.forecast.candles, data.predDays);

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
  .handler(({ data }) =>
    kronosEnabled
      ? kronosLoader(JSON.stringify(data))
      : Promise.resolve({
          symbol: data.symbol,
          error: "Kronos özelliği doğrulanmış bir sağlayıcıyla etkinleştirilmedi.",
          predictions: [],
        }),
  );
