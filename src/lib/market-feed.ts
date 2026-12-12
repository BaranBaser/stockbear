import { fetchText } from "./http";
import { compareDecimal, percentChange, subtractDecimal } from "./decimal";
import { z } from "zod";

const symbolSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(1)
  .max(25)
  .regex(/^[A-Z0-9^][A-Z0-9.^=-]*$/);
export const stockInput = z.object({ symbol: symbolSchema.default("THYAO") });
export const historyInput = stockInput.extend({
  range: z
    .enum(["1d", "5d", "1mo", "3mo", "6mo", "1y", "2y", "5y", "10y", "max"])
    .default("1mo"),
  interval: z.enum(["5m", "15m", "60m", "1d"]).default("1d"),
});
export const batchInput = z.object({
  limit: z.number().int().min(0).max(1000).default(0),
});

const metadataSchema = z.record(z.string(), z.unknown());
const chartSchema = z.object({ meta: metadataSchema }).passthrough();
const historyChartSchema = chartSchema.extend({ meta: metadataSchema.catch({}) });
type YahooChart = z.infer<typeof chartSchema>;
const receivedAt = new WeakMap<object, string>();
const providerDecimals = new WeakMap<object, Record<string, string>>();
const quoteDecimalKeys = ["regularMarketPrice", "previousClose", "chartPreviousClose",
  "regularMarketDayHigh", "regularMarketDayLow", "regularMarketVolume",
  "fiftyTwoWeekHigh", "fiftyTwoWeekLow"] as const;
type QuoteDecimalKey = (typeof quoteDecimalKeys)[number];

// Node 24 supplies the original JSON numeric token to the reviver.
// Keep the number for geometry/models and its source text for display and arithmetic.
function parseProviderJSON(text: string): unknown {
  return JSON.parse(text, function (this: object, key, value, context?: { source?: string }) {
    if (typeof value === "number" && context?.source && context.source.length <= 128 &&
      (Array.isArray(this) || quoteDecimalKeys.some((field) => field === key))) {
      const fields = providerDecimals.get(this) ?? Object.create(null) as Record<string, string>;
      fields[key] = context.source;
      providerDecimals.set(this, fields);
    }
    return value;
  });
}
const positive = z.number().finite().positive();
const nonnegative = z.number().finite().nonnegative();
const optionalNumber = (value: unknown) =>
  nonnegative.safeParse(value).success ? (value as number) : 0;
const isoTime = (value: unknown) =>
  new Date(positive.parse(value) * 1000).toISOString();

export function parseQuote(value: unknown, expectedSymbol?: string) {
  const { meta } = chartSchema.parse(value);
  const decimalText: Partial<Record<QuoteDecimalKey, string>> | undefined = providerDecimals.get((value as YahooChart).meta);
  const fetchedAt = receivedAt.get(value as object) ?? new Date().toISOString();
  const symbol = z.string().min(1).parse(meta.symbol);
  if (expectedSymbol && symbol.toUpperCase() !== expectedSymbol.toUpperCase())
    throw new Error("Veri sembolü eşleşmiyor.");
  const currency = readMarketCurrency(meta, expectedSymbol ?? symbol);
  const price = positive.parse(meta.regularMarketPrice);
  const prevCloseKey = meta.previousClose == null ? "chartPreviousClose" : "previousClose";
  const prevClose = positive.parse(meta[prevCloseKey]);
  const asOf = isoTime(meta.regularMarketTime);
  if (Date.parse(asOf) > Date.now())
    throw new Error("Veri sağlayıcısının zaman damgası gelecekte.");
  return {
    symbol,
    currency,
    name: String(meta.shortName || meta.longName || symbol),
    price,
    prevClose,
    decimalText,
    change: subtractDecimal(decimalText?.regularMarketPrice ?? price, decimalText?.[prevCloseKey] ?? prevClose),
    changePercent: percentChange(decimalText?.[prevCloseKey] ?? prevClose, decimalText?.regularMarketPrice ?? price) ?? 0,
    high: optionalNumber(meta.regularMarketDayHigh),
    low: optionalNumber(meta.regularMarketDayLow),
    volume: optionalNumber(meta.regularMarketVolume),
    high52: optionalNumber(meta.fiftyTwoWeekHigh),
    low52: optionalNumber(meta.fiftyTwoWeekLow),
    source: "Yahoo Finance" as const,
    asOf,
    fetchedAt,
  };
}
export function readMarketCurrency(meta: Record<string, unknown>, symbol: string) {
  const currency = typeof meta.currency === "string" && /^[A-Z]{3}$/.test(meta.currency)
    ? meta.currency
    : "—";
  if (symbol.toUpperCase().endsWith(".IS") && currency !== "—" && currency !== "TRY")
    throw new Error("BIST verisinin para birimi TRY değil.");
  return currency;
}

export type MarketQuote = ReturnType<typeof parseQuote>;
export function retainPreviousQuotes<
  T extends MarketQuote,
  B extends { stocks: T[]; unavailableSymbols: string[] },
>(current: B, previous?: { stocks: T[] }): B {
  const unavailable = new Set(current.unavailableSymbols);
  const retained =
    previous?.stocks.filter((quote) => unavailable.has(quote.symbol)) ?? [];
  return { ...current, stocks: [...current.stocks, ...retained] };
}
export type HistoryPoint = {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  partial?: boolean;
  volumeMissing?: true;
  decimalText?: Partial<Record<"open" | "high" | "low" | "close" | "volume", string>>;
};

export function parseHistory(value: unknown): HistoryPoint[] {
  // A corrupt candle must not invalidate valid neighbouring candles.
  const raw = value as {
    timestamp?: unknown[];
    indicators?: {
      quote?: {
        open?: unknown[];
        high?: unknown[];
        low?: unknown[];
        close?: unknown[];
        volume?: unknown[];
      }[];
    };
    meta?: {
      currentTradingPeriod?: {
        regular?: {
          start?: unknown;
          end?: unknown;
        };
      };
    };
  };
  const quote = raw?.indicators?.quote?.[0];
  if (!Array.isArray(raw?.timestamp) || !quote)
    throw new Error("Geçmiş veri alınamadı.");
  const rows = new Map<number, HistoryPoint>();
  raw.timestamp.forEach((time, i) => {
    const values = [
      quote.open?.[i],
      quote.high?.[i],
      quote.low?.[i],
      quote.close?.[i],
    ];
    if (
      !positive.safeParse(time).success ||
      (time as number) > Date.now() / 1000 ||
      values.some((v) => !positive.safeParse(v).success)
    )
      return;
    const [open, high, low, close] = values as number[];
    const decimalText: NonNullable<HistoryPoint["decimalText"]> = {};
    for (const field of ["open", "high", "low", "close", "volume"] as const) {
      const column = quote[field];
      const token = column && providerDecimals.get(column)?.[i];
      if (token !== undefined && (field !== "volume" || nonnegative.safeParse(column?.[i]).success))
        decimalText[field] = token;
    }
    const exactLow = decimalText.low ?? low;
    const exactHigh = decimalText.high ?? high;
    const exactOpen = decimalText.open ?? open;
    const exactClose = decimalText.close ?? close;
    if (compareDecimal(exactLow, exactOpen) > 0 || compareDecimal(exactLow, exactClose) > 0 ||
      compareDecimal(exactHigh, exactOpen) < 0 || compareDecimal(exactHigh, exactClose) < 0) return;
    rows.set(time as number, {
      ...(Object.keys(decimalText).length > 0 && { decimalText }),
      date: isoTime(time),
      open,
      high,
      low,
      close,
      volume: optionalNumber(quote.volume?.[i]),
      ...(!nonnegative.safeParse(quote.volume?.[i]).success && { volumeMissing: true as const }),
    });
  });
  if (!rows.size) throw new Error("Geçerli geçmiş veri bulunamadı.");
  const points = [...rows.entries()].sort(([a], [b]) => a - b).map(([, row]) => row);
  const latest = points.at(-1);
  if (latest && raw.meta && typeof raw.meta === "object") {
    const tradingPeriod = raw.meta.currentTradingPeriod?.regular;
    const start = tradingPeriod?.start;
    const end = tradingPeriod?.end;
    const latestTimestamp = Date.parse(latest.date) / 1000;
    if (
      typeof start === "number" &&
      typeof end === "number" &&
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      start * 1000 <= Date.now() &&
      end * 1000 > Date.now() &&
      latestTimestamp >= start &&
      latestTimestamp < end
    ) {
      latest.partial = true;
    }
  }
  return points;
}

export async function collectQuotes<T extends MarketQuote>(
  symbols: string[],
  load: (symbol: string) => Promise<T>,
  concurrency = 10,
  budgetMs = 20_000,
) {
  const startedAt = Date.now();
  const stocks: T[] = [];
  const unavailableSymbols: string[] = [];
  for (let i = 0; i < symbols.length; i += concurrency) {
    if (Date.now() - startedAt >= budgetMs) {
      unavailableSymbols.push(...symbols.slice(i));
      break;
    }
    const batch = symbols.slice(i, i + concurrency);
    const remaining = budgetMs - (Date.now() - startedAt);
    const results = await Promise.allSettled(
      batch.map(async (symbol) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          return await Promise.race([
            load(symbol),
            new Promise<never>((_, reject) => {
              timer = setTimeout(
                () => reject(new Error("Toplam istek süresi doldu.")),
                remaining,
              );
            }),
          ]);
        } finally {
          clearTimeout(timer);
        }
      }),
    );
    results.forEach((result, index) => {
      if (result.status === "fulfilled") stocks.push(result.value);
      else unavailableSymbols.push(batch[index]);
    });
  }
  if (!stocks.length)
    throw new Error("Piyasa verisi alınamadı. Lütfen tekrar deneyin.");
  return {
    stocks,
    unavailableSymbols,
    requestedCount: symbols.length,
    source: "Yahoo Finance" as const,
  };
}

export function createYahooClient(
  fetcher: typeof fetch = fetch,
  timeoutMs = 8000,
) {
  const cache = new Map<string, { data: YahooChart; at: number }>();
  const pending = new Map<string, Promise<YahooChart>>();
  return function load(
    symbol: string,
    range = "1d",
    interval = "1d",
    purpose: "quote" | "history" = "quote",
  ): Promise<YahooChart> {
    const key = [symbol, range, interval, purpose].join(":");
    const cached = cache.get(key);
    if (cached && Date.now() - cached.at < 60000)
      return Promise.resolve(cached.data);
    const running = pending.get(key);
    if (running) return running;
    if (pending.size >= 1000)
      return Promise.reject(
        new Error("Veri servisi meşgul. Daha sonra tekrar deneyin."),
      );
    const request = (async () => {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?${new URLSearchParams({ range, interval })}`;
      const json = parseProviderJSON(await fetchText(
        url,
        { headers: { "User-Agent": "Mozilla/5.0" } },
        timeoutMs,
        fetcher,
      )) as { chart?: { result?: unknown[] } };
      const result = json.chart?.result?.[0];
      const data = purpose === "quote" ? chartSchema.parse(result) : historyChartSchema.parse(result);
      receivedAt.set(data, new Date().toISOString());
      const rawMeta = (result as YahooChart).meta;
      const rawDecimals = rawMeta && providerDecimals.get(rawMeta);
      if (rawDecimals) providerDecimals.set(data.meta, rawDecimals);
      if (purpose === "quote") {
        parseQuote(data, symbol);
      } else {
        const returnedSymbol = data.meta.symbol;
        if (returnedSymbol !== undefined && (
          typeof returnedSymbol !== "string" || returnedSymbol.toUpperCase() !== symbol.toUpperCase()
        )) throw new Error("Geçmiş veri sembolü eşleşmiyor.");
        readMarketCurrency(data.meta, symbol);
        parseHistory(data);
      }
      // Keep the process cache bounded, including arbitrary valid user symbols.
      if (cache.size >= 1000) cache.delete(cache.keys().next().value!);
      cache.set(key, { data, at: Date.now() });
      return data;
    })();
    pending.set(key, request);
    void request.finally(() => pending.delete(key)).catch(() => {});
    return request;
  };
}
