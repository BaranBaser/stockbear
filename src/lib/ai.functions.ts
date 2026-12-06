import { createServerFn } from "@tanstack/react-start";
import { SECTOR_MAP } from "./market-data";
import { findShare, shares } from "./catalog";

// ─── Yahoo Finance helpers ──────────────────────────────────────────────────

const YF_BASE = "https://query1.finance.yahoo.com/v8/finance/chart";

// Simple in-memory cache for Yahoo Finance API calls
const yfCache = new Map<string, { data: unknown; timestamp: number }>();
const CACHE_TTL = 60_000; // 60 seconds

async function yfFetch(symbol: string, range = "1d", interval = "1d") {
  if (!symbol) return null;
  try {
    const cacheKey = `${symbol}:${range}:${interval}`;
    const cached = yfCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return cached.data as Record<string, unknown>;
    }

    const url = `${YF_BASE}/${encodeURIComponent(symbol)}?interval=${interval}&range=${range}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const json = await res.json();
    const result = json.chart?.result?.[0] ?? null;
    
    if (result) {
      yfCache.set(cacheKey, { data: result, timestamp: Date.now() });
    }
    
    return result;
  } catch (e) {
    console.warn("yfFetch error:", symbol, e);
    return null;
  }
}

function parseMeta(result: Record<string, unknown>) {
  const meta = result?.meta as Record<string, unknown> | undefined;
  if (!meta) return null;
  const price = (meta.regularMarketPrice as number) ?? 0;
  const prevClose = (meta.chartPreviousClose as number) ?? 0;
  const change = price - prevClose;
  const changePercent = prevClose ? ((price - prevClose) / prevClose) * 100 : 0;
  return {
    symbol: meta.symbol as string,
    name: (meta.shortName || meta.longName || meta.symbol) as string,
    price,
    prevClose,
    change,
    changePercent,
    high: (meta.regularMarketDayHigh as number) ?? 0,
    low: (meta.regularMarketDayLow as number) ?? 0,
    volume: (meta.regularMarketVolume as number) ?? 0,
    high52: (meta.fiftyTwoWeekHigh as number) ?? 0,
    low52: (meta.fiftyTwoWeekLow as number) ?? 0,
  };
}

// ─── Market Indexes ─────────────────────────────────────────────────────────

type IndexData = {
  name: string;
  symbol: string;
  value: number;
  change: number;
  changePercent: number;
  prevClose: number;
  high: number;
  low: number;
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
        const meta = parseMeta(result as Record<string, unknown>);
        if (!meta) return null;
        const change = meta.price - meta.prevClose;
        const changePercent = meta.prevClose ? (change / meta.prevClose) * 100 : 0;
        return {
          name: idx.name,
          symbol: idx.symbol,
          value: meta.price,
          change,
          changePercent,
          prevClose: meta.prevClose,
          high: meta.high,
          low: meta.low,
        } as IndexData;
      }),
    );
    return results
      .filter((r): r is PromiseFulfilledResult<IndexData | null> => r.status === "fulfilled")
      .map((r) => r.value)
      .filter(Boolean) as IndexData[];
  });

// ─── BIST Stocks (Genişletilmiş) ───────────────────────────────────────────

export type StockData = {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  high: number;
  low: number;
  high52: number;
  low52: number;
  sector: string;
};

const BIST_SYMBOLS = shares.map(({ symbol }) => symbol);

// Global & US Stocks + ETFs (NasDaq, S&P, Europe, Funds)
export const GLOBAL_SYMBOLS = [
  "AAPL", "MSFT", "GOOGL", "AMZN", "NVDA", "META", "TSLA", "NFLX", "AMD", "INTC", 
  "QCOM", "AVGO", "CSCO", "ADBE", "CRM", "PEP", "KO", "MCD", "NKE", "JPM", "BAC", "V", "MA",
  "ASML", "SAP", "NVO", "LVMUY", "TTE", "SNY", "NVS", "BABA", "TSM",
  "SPY", "QQQ", "DIA", "IWM", "GLD", "SLV", "USO", "ARKK", "VTI", "VOO",
  "IBIT", "FBTC", "MSTR", "COIN"
];

function formatYfSymbol(sym: string): string {
  if (GLOBAL_SYMBOLS.includes(sym)) return sym;
  const share = findShare(sym);
  if (share) return share.yahooSymbol ?? "";
  return sym.includes(".") ? sym : `${sym}.IS`;
}

// Toplu veri çekme (batch) — 50'li gruplar halinde
async function fetchBatch(symbols: string[], batchSize = 50): Promise<StockData[]> {
  const results: StockData[] = [];
  for (let i = 0; i < symbols.length; i += batchSize) {
    const batch = symbols.slice(i, i + batchSize);
    const batchResults = await Promise.allSettled(
      batch.map(async (sym) => {
        const yfSym = formatYfSymbol(sym);
        const result = await yfFetch(yfSym);
        const meta = parseMeta(result as Record<string, unknown>);
        if (!meta) return null;
        const changePercent = meta.prevClose
          ? ((meta.price - meta.prevClose) / meta.prevClose) * 100
          : 0;
        return {
          symbol: sym,
          name: meta.name,
          price: meta.price,
          change: meta.change,
          changePercent,
          volume: meta.volume,
          high: meta.high,
          low: meta.low,
          high52: meta.high52,
          low52: meta.low52,
          sector: SECTOR_MAP[sym] || "Diğer",
        } as StockData;
      }),
    );
    results.push(
      ...batchResults
        .filter((r): r is PromiseFulfilledResult<StockData | null> => r.status === "fulfilled")
        .map((r) => r.value)
        .filter(Boolean) as StockData[],
    );
  }
  return results;
}

export const fetchBistData = createServerFn({ method: "GET" })
  .validator((input: unknown) => {
    const obj = input as { limit?: number };
    return { limit: obj?.limit || 0 };
  })
  .handler(async ({ data }) => {
    const all = await fetchBatch(BIST_SYMBOLS);
    return data.limit > 0 ? all.slice(0, data.limit) : all;
  });

export const fetchSingleStock = createServerFn({ method: "GET" })
  .validator((input: unknown) => {
    const obj = input as { symbol?: string };
    return { symbol: (obj?.symbol || "THYAO").toUpperCase() };
  })
  .handler(async ({ data }) => {
    const result = await yfFetch(formatYfSymbol(data.symbol));
    return parseMeta(result as Record<string, unknown>);
  });

export const fetchStockHistory = createServerFn({ method: "GET" })
  .validator((input: unknown) => {
    const obj = input as { symbol?: string; range?: string };
    return {
      symbol: (obj?.symbol || "THYAO").toUpperCase(),
      range: obj?.range || "1mo",
    };
  })
  .handler(async ({ data }) => {
    try {
      const result = await yfFetch(formatYfSymbol(data.symbol), data.range);
      if (!result?.timestamp || !result?.indicators?.quote?.[0]) return [];
      const quotes = result.indicators.quote[0];
      
      let lastValidClose = 0;
      
      // Data Sanitization - Forward Fill
      const history = result.timestamp.map((ts: number, i: number) => {
        let close = quotes.close[i];
        if (close === null || close === undefined || close === 0) {
          close = lastValidClose;
        } else {
          lastValidClose = close;
        }

        const open = quotes.open[i] || close;
        const high = quotes.high[i] || close;
        const low = quotes.low[i] || close;
        const volume = quotes.volume[i] || 0;

        return {
          date: new Date(ts * 1000).toISOString(),
          open,
          high,
          low,
          close,
          volume,
        };
      });

      // Backfill for leading zeros (if the first few records are null/0)
      const firstValid = history.find((h: any) => h.close > 0)?.close || 0;
      if (firstValid > 0) {
        history.forEach((h: any) => {
          if (h.close === 0) {
            h.close = firstValid;
            h.open = firstValid;
            h.high = firstValid;
            h.low = firstValid;
          }
        });
      }

      return history;
    } catch (e) {
      console.warn("fetchHistory error:", data.symbol, e);
      return [];
    }
  });

// ─── News (RSS -> JSON proxy) ──────────────────────────────────────────────

type NewsItem = {
  id: number;
  title: string;
  source: string;
  time: string;
  url: string;
  tag: string;
  impact: "high" | "medium" | "low";
  thumbnail?: string;
};

export const fetchNews = createServerFn({ method: "GET" })
  .validator((input: unknown) => {
    const obj = input as { symbol?: string };
    return { symbol: (obj?.symbol || "").toUpperCase() };
  })
  .handler(async ({ data }) => {
    try {
      const queries = ["borsa piyasa", "bist hisse", "türkiye ekonomi"];
      if (data.symbol) {
        queries.unshift(`${data.symbol} hisse`);
      }
      const allItems: Array<{
        title: string;
        publisher: string;
        link: string;
        providerPublishTime: number;
        thumbnail?: { resolutions: Array<{ url: string }> };
      }> = [];

      for (const q of queries) {
        try {
          const res = await fetch(
            `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotes_count=0&news_count=10&lang=tr-TR`,
            { headers: { "User-Agent": "Mozilla/5.0" } },
          );
          if (res.ok) {
            const json = await res.json();
            if (json.news) allItems.push(...json.news);
          }
        } catch (e) { console.warn("News fetch error:", e); }
      }

      // Tekrarlanan haberleri temizle
      const seen = new Set<string>();
      const unique = allItems.filter((n) => {
        if (seen.has(n.title)) return false;
        seen.add(n.title);
        return true;
      });

      if (unique.length === 0) return getFallbackNews();

      return unique.slice(0, 30).map((n, i): NewsItem => ({
        id: i + 1,
        title: n.title,
        source: n.publisher,
        time: timeAgo(n.providerPublishTime * 1000),
        url: n.link,
        tag: guessTag(n.title),
        impact: guessImpact(n.title),
        thumbnail: n.thumbnail?.resolutions?.[0]?.url,
      }));
    } catch (e) {
      console.warn("fetchNews error:", e);
      return getFallbackNews();
    }
  });

function getFallbackNews(): NewsItem[] {
  return [
    { id: 1, title: "Piyasalar güncel verileri bekliyor", source: "stockbear", time: "şimdi", url: "#", tag: "Piyasa", impact: "medium" },
    { id: 2, title: "BIST 100 endeksi işlem görüyor", source: "stockbear", time: "şimdi", url: "#", tag: "BIST", impact: "medium" },
  ];
}

function timeAgo(dateMs: number): string {
  const diff = Date.now() - dateMs;
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins} dk önce`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} saat önce`;
  return `${Math.floor(hrs / 24)} gün önce`;
}

function guessTag(title: string): string {
  const t = title.toLowerCase();
  if (t.includes("faiz") || t.includes("tcmb")) return "Ekonomi";
  if (t.includes("bist") || t.includes("endeks")) return "BIST";
  if (t.includes("dolar") || t.includes("euro") || t.includes("kur")) return "Döviz";
  if (t.includes("altın") || t.includes("emtia")) return "Emtia";
  if (t.includes("abd") || t.includes("fed")) return "Global";
  return "Piyasa";
}

function guessImpact(title: string): "high" | "medium" | "low" {
  const t = title.toLowerCase();
  if (t.includes("faiz") || t.includes("tcmb") || t.includes("enflasyon") || t.includes("tarım")) return "high";
  if (t.includes("bist") || t.includes("endeks") || t.includes("kar")) return "medium";
  return "low";
}

// ─── Economic Calendar ──────────────────────────────────────────────────────

type CalendarEvent = {
  date: string;
  time: string;
  event: string;
  country: string;
  impact: "high" | "medium" | "low";
  forecast: string;
  previous: string;
};

export const fetchCalendar = createServerFn({ method: "GET" })
  .validator(() => ({}))
  .handler(async () => {
    try {
      const res = await fetch(
        "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
        { headers: { "User-Agent": "Mozilla/5.0" } },
      );
      if (!res.ok) return getFallbackCalendar();
      const json = await res.json();
      const items = json as Array<{
        title: string;
        date: string;
        country: string;
        impact: string;
        forecast: string;
        previous: string;
      }>;
      if (!items || items.length === 0) return getFallbackCalendar();
      return items.slice(0, 20).map((e): CalendarEvent => ({
        date: formatDate(e.date),
        time: new Date(e.date).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
        event: e.title,
        country: countryFlag(e.country),
        impact: e.impact === "High" ? "high" : e.impact === "Medium" ? "medium" : "low",
        forecast: e.forecast || "-",
        previous: e.previous || "-",
      }));
    } catch (e) {
      console.warn("fetchCalendar error:", e);
      return getFallbackCalendar();
    }
  });

function getFallbackCalendar(): CalendarEvent[] {
  const now = new Date();
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    return {
      date: d.toLocaleDateString("tr-TR", { day: "2-digit", month: "short" }),
      time: "10:00",
      event: "Veri yükleniyor...",
      country: "🌍",
      impact: "medium" as const,
      forecast: "-",
      previous: "-",
    };
  });
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "short" });
}

function countryFlag(code: string): string {
  const flags: Record<string, string> = {
    US: "🇺🇸", TR: "🇹🇷", EU: "🇪🇺", GB: "🇬🇧", DE: "🇩🇪", JP: "🇯🇵", CN: "🇨🇳",
  };
  return flags[code] || "🌍";
}

// ─── AI Engine Integration ──────────────────────────────────────────────────

import { runAIEngine, runSimpleTechnicalEngine } from "./ml.engine";

// Fetch history and run ML engine for a single stock
export const fetchSingleAiAnalysis = createServerFn({ method: "GET" })
  .validator((input: unknown) => {
    const obj = input as { symbol?: string; dataCount?: number };
    return { 
      symbol: (obj?.symbol || "THYAO").toUpperCase(),
      dataCount: obj?.dataCount || 252
    };
  })
  .handler(async ({ data }) => {
    try {
      // Fetch maximum available data (e.g. 5y) to ensure we can slice up to dataCount (max ~1250 days)
      const result = await yfFetch(formatYfSymbol(data.symbol), "5y");
      if (!result?.timestamp || !result?.indicators?.quote?.[0]) return null;
      
      const quotes = result.indicators.quote[0];
      const history = result.timestamp.map((_ts: number, i: number) => ({
        close: quotes.close[i],
        volume: quotes.volume[i],
      })).filter((h: { close: number; volume: number }) => h.close != null);

      if (history.length < 30) return null;
      
      const analysis = await runAIEngine(history, data.symbol, data.dataCount);
      return { symbol: data.symbol, analysis };
    } catch (e) {
      console.warn("fetchSingleAiAnalysis error:", data.symbol, e);
      return null;
    }
  });

// Fetch history and run Simple Technical Engine for all symbols (AL/SAT only)
// Uses v8 chart API with concurrency-limited parallel fetches
export const fetchTechnicalSignals = createServerFn({ method: "GET" })
  .validator(() => ({}))
  .handler(async () => {
    const bist = BIST_SYMBOLS.slice(0, 80);
    const allSymbols = Array.from(new Set([...bist, ...GLOBAL_SYMBOLS]));
    const results: { symbol: string; analysis: { decision: string; rawScore: number; currentPrice: number } }[] = [];
    
    const CONCURRENCY = 10;
    for (let i = 0; i < allSymbols.length; i += CONCURRENCY) {
      const batch = allSymbols.slice(i, i + CONCURRENCY);
      const batchResults = await Promise.allSettled(
        batch.map(async (sym) => {
          const fullSymbol = formatYfSymbol(sym);
          if (!fullSymbol) return null;
          const url = `https://query1.finance.yahoo.com/v8/finance/chart/${fullSymbol}?range=3mo&interval=1d`;
          const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
          if (!res.ok) return null;
          const json = await res.json();
          const closes = json?.chart?.result?.[0]?.indicators?.quote?.[0]?.close as (number | null)[] | undefined;
          if (!closes) return null;
          
          let lastValid = 0;
          const cleanedCloses = closes.map((c) => {
            if (c === null || c === undefined || c === 0) {
               return lastValid;
            }
            lastValid = c;
            return c;
          });
          
          const firstValidClose = cleanedCloses.find((c) => c > 0) || 0;
          const history = cleanedCloses.map((c) => ({ close: c === 0 ? firstValidClose : c }));
          
          if (history.length < 30) return null;
          const analysis = runSimpleTechnicalEngine(history, sym);
          if (analysis.decision === "AL" || analysis.decision === "SAT") {
            return { symbol: sym, analysis };
          }
          return null;
        })
      );
      for (const r of batchResults) {
        if (r.status === "fulfilled" && r.value) results.push(r.value);
      }
    }
    
    results.sort((a, b) => b.analysis.rawScore - a.analysis.rawScore);
    return results;
  });

// ─── Kronos Foundation Model Prediction ─────────────────────────────────────

export const fetchKronosPrediction = createServerFn({ method: "GET" })
  .validator((input: unknown) => {
    const obj = input as { symbol?: string; predDays?: number };
    return {
      symbol: (obj?.symbol || "THYAO").toUpperCase(),
      predDays: obj?.predDays || 14,
    };
  })
  .handler(async ({ data }) => {
    try {
      const yfSym = formatYfSymbol(data.symbol);
      const KRONOS_API = "https://demolifted-kronos-market-forecast.hf.space/api/predict";

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 120_000);

      const response = await fetch(KRONOS_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "yahoo",
          symbol: yfSym,
          interval: "1d",
          horizon: data.predDays,
          model: "small", // "small" model is faster
        }),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorText = await response.text().catch(() => "Bilinmeyen hata");
        console.warn(`[Kronos] API hatası (${response.status}):`, errorText);
        return { symbol: data.symbol, error: `API hatası: ${response.status}`, predictions: [] };
      }

      const json = await response.json();
      
      // json format: { context: [...], forecast: { candles: [...], p10: [...], p90: [...] } }
      if (!json.forecast || !json.forecast.candles) {
        return { symbol: data.symbol, error: "Beklenmeyen API yanıtı", predictions: [] };
      }

      const candles = json.forecast.candles;

      const predictions = candles.map((c: any) => ({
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
  });
