import type { IChartApi, LogicalRange, SeriesMarker, UTCTimestamp } from "lightweight-charts";
import { MarketDataStatus } from "@/components/MarketDataStatus";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, useRef, useEffect, useMemo } from "react";
import { Search, TrendingUp, TrendingDown } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { AppShell, PageHeader } from "@/components/AppShell";
import { fetchStockHistory } from "@/lib/ai.functions";
import { stocks } from "@/lib/market-data";
import { useLivePrice } from "@/lib/useLivePrice";
import { z } from "zod";
import { calcRSI, calcWilliamsR } from "@/lib/ml.engine";
import { useAuth } from "@/lib/useAuth";
import { compareChartPings, useChartPings } from "@/lib/chart-pings";

const searchSchema = z.object({
  symbol: z.string().default("THYAO"),
});

export const Route = createFileRoute("/grafik")({
  validateSearch: (search: Record<string, unknown>) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Teknik Grafik — stockbear" },
      { name: "description", content: "TradingView tarzı interaktif mum grafiği, teknik göstergeler ve fiyat analizi." },
      { property: "og:title", content: "Teknik Grafik — stockbear" },
    ],
  }),
  component: GrafikPage,
});

function formatPingDifference(priceDelta: number, percentDelta: number | null) {
  const amount = `${priceDelta >= 0 ? "+" : ""}${priceDelta.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const percent = percentDelta === null
    ? "—"
    : `${percentDelta >= 0 ? "+" : ""}${percentDelta.toFixed(2)}%`;
  return `${amount} · ${percent}`;
}

function computeSMA(closes: number[], period: number): (number | undefined)[] {
  const result: (number | undefined)[] = [];
  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1) {
      result.push(undefined);
    } else {
      const slice = closes.slice(i - period + 1, i + 1);
      result.push(slice.reduce((a, b) => a + b, 0) / period);
    }
  }
  return result;
}

function computeEMA(closes: number[], period: number): (number | undefined)[] {
  const result: (number | undefined)[] = [];
  const k = 2 / (period + 1);
  let ema = 0;
  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1) {
      result.push(undefined);
    } else if (i === period - 1) {
      ema = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
      result.push(ema);
    } else {
      ema = closes[i] * k + ema * (1 - k);
      result.push(ema);
    }
  }
  return result;
}

function marketDay(timestamp: number) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(timestamp));
}

function GrafikPage() {
  const { symbol } = Route.useSearch();
  const navigate = useNavigate();
  type HistoryRange = "1d" | "5d" | "1mo" | "3mo" | "6mo" | "1y" | "2y";
  const [range, setRange] = useState<HistoryRange>("6mo");
  const [interval, setInterval] = useState<"5m" | "15m" | "60m" | "1d">("1d");
  const [indicators, setIndicators] = useState({
    sma20: true,
    sma50: false,
    ema12: false,
    bollinger: false,
    rsi: false,
    williamsR: true,
  });
  const [searchInput, setSearchInput] = useState(symbol);
  const { user, loading: authLoading } = useAuth();
  const pingScope = authLoading ? "unresolved" : user?.id ?? "guest";
  const pingState = useChartPings(pingScope);
  const [newSeriesName, setNewSeriesName] = useState("");
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const visibleLogicalRangeRef = useRef<LogicalRange | null>(null);
  const logicalRangeKeyRef = useRef({ symbol, range, interval });

  const fetchHistory = useServerFn(fetchStockHistory);

  const { data: history = [], isLoading, isError: historyError, refetch: refreshHistory } = useQuery({
    queryKey: ["stock-history", symbol, range, interval],
    queryFn: () => fetchHistory({ data: { symbol, range, interval } }),
    retry: false,
    staleTime: 300_000,
    throwOnError: false,
  });

  const quote = useLivePrice(symbol);
  const { price, changePercent, isLoading: priceLoading, hasData } = quote;

  const stockName = useMemo(
    () => stocks.find((s) => s.symbol === symbol)?.name || symbol,
    [symbol],
  );

  useEffect(() => {
    setSearchInput(symbol);
  }, [symbol]);

  useEffect(() => {
    if (
      logicalRangeKeyRef.current.symbol !== symbol ||
        logicalRangeKeyRef.current.range !== range ||
      logicalRangeKeyRef.current.interval !== interval
    ) {
      visibleLogicalRangeRef.current = null;
      logicalRangeKeyRef.current = { symbol, range, interval };
    }
  }, [symbol, range, interval]);

  const candleData = useMemo(() => {
    return history.map((p: { date: string; open: number; high: number; low: number; close: number }) => ({
      time: Math.floor(new Date(p.date).getTime() / 1000) as unknown as number,
      open: p.open,
      high: p.high,
      low: p.low,
      close: p.close,
    }));
  }, [history]);

  const closes = useMemo(() => history.map((p: { close: number }) => p.close), [history]);

  const sma20Data = useMemo(() => {
    if (!indicators.sma20 || closes.length === 0) return [];
    const sma = computeSMA(closes, 20);
    return sma
      .map((v, i) => ({
        time: Math.floor(new Date(history[i].date).getTime() / 1000),
        value: v,
      }))
      .filter((p): p is { time: number; value: number } => p.value !== undefined);
  }, [closes, history, indicators.sma20]);

  const sma50Data = useMemo(() => {
    if (!indicators.sma50 || closes.length === 0) return [];
    const sma = computeSMA(closes, 50);
    return sma
      .map((v, i) => ({
        time: Math.floor(new Date(history[i].date).getTime() / 1000),
        value: v,
      }))
      .filter((p): p is { time: number; value: number } => p.value !== undefined);
  }, [closes, history, indicators.sma50]);

  const ema12Data = useMemo(() => {
    if (!indicators.ema12 || closes.length === 0) return [];
    const ema = computeEMA(closes, 12);
    return ema
      .map((v, i) => ({
        time: Math.floor(new Date(history[i].date).getTime() / 1000),
        value: v,
      }))
      .filter((p): p is { time: number; value: number } => p.value !== undefined);
  }, [closes, history, indicators.ema12]);

  const bollingerData = useMemo(() => {
    if (!indicators.bollinger || closes.length < 20) return null;
    const upper: { time: number; value: number }[] = [];
    const lower: { time: number; value: number }[] = [];
    for (let i = 19; i < closes.length; i++) {
      const slice = closes.slice(i - 19, i + 1);
      const mid = slice.reduce((a: number, b: number) => a + b, 0) / 20;
      const variance = slice.reduce((acc: number, val: number) => acc + Math.pow(val - mid, 2), 0) / 20;
      const std = Math.sqrt(variance);
      const time = Math.floor(new Date(history[i].date).getTime() / 1000);
      upper.push({ time, value: mid + 2 * std });
      lower.push({ time, value: mid - 2 * std });
    }
    return { upper, lower };
  }, [closes, history, indicators.bollinger]);

  const rsiData = useMemo(() => {
    if (!indicators.rsi || closes.length < 15) return [];
    const rsiValues: { time: number; value: number }[] = [];
    for (let i = 14; i < closes.length; i++) {
      rsiValues.push({
        time: Math.floor(new Date(history[i].date).getTime() / 1000),
        value: calcRSI(closes.slice(0, i + 1), 14),
      });
    }
    return rsiValues;
  }, [closes, history, indicators.rsi]);

  const williamsRData = useMemo(() => {
    if (!indicators.williamsR || history.length < 14) return [];
    const values: { time: number; value: number }[] = [];
    for (let i = 13; i < history.length; i++) {
      const candles = history.slice(0, i + 1);
      const value = calcWilliamsR(
        closes.slice(0, i + 1),
        candles.map((c) => c.high),
        candles.map((c) => c.low),
        14,
      );
      if (value === null) continue;
      values.push({
        time: Math.floor(new Date(history[i].date).getTime() / 1000),
        value,
      });
    }
    return values;
  }, [closes, history, indicators.williamsR]);

  useEffect(() => {
    if (!chartContainerRef.current || candleData.length === 0) return;

    let cancelled = false;

    const init = async () => {
      const { createChart, CandlestickSeries, LineSeries, createSeriesMarkers } = await import("lightweight-charts");

      if (cancelled || !chartContainerRef.current) return;

      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }

      const chart = createChart(chartContainerRef.current, {
        width: chartContainerRef.current.clientWidth,
        height: 500,
        layout: { background: { color: "transparent" }, textColor: "#7f8897" },
        grid: { vertLines: { color: "rgba(127, 136, 151, 0.17)" }, horzLines: { color: "rgba(127, 136, 151, 0.17)" } },
        crosshair: { mode: 0 },
        timeScale: { timeVisible: false, borderColor: "#7f8897" },
      });

      const candleSeries = chart.addSeries(CandlestickSeries, {
        upColor: "#22c55e",
        downColor: "#ef4444",
        borderUpColor: "#22c55e",
        borderDownColor: "#ef4444",
        wickUpColor: "#22c55e",
        wickDownColor: "#ef4444",
      });

      candleSeries.setData(candleData.map(point => ({ ...point, time: point.time as UTCTimestamp })));
      createSeriesMarkers(
        candleSeries,
        pingState.data.pings
          .filter((ping) => ping.symbol === symbol)
          .flatMap((ping): SeriesMarker<UTCTimestamp>[] => {
            const pingDay = marketDay(Date.parse(ping.time));
            const bar = candleData.find((candle) => marketDay(candle.time * 1000) === pingDay);
            if (!bar) return [];
            return [{
              id: ping.id,
              time: bar.time as UTCTimestamp,
              position: "atPriceMiddle",
              price: ping.price,
              shape: "circle",
              color: "#f2c94c",
              text: String(ping.sequence),
              size: 1,
            }];
          }),
      );
      const orderedPings = pingState.data.pings
        .filter((ping) => ping.symbol === symbol)
        .sort((a, b) => a.seriesId.localeCompare(b.seriesId) || a.sequence - b.sequence);
      for (const ping of orderedPings) {
        const next = orderedPings.find((candidate) =>
          candidate.seriesId === ping.seriesId &&
          candidate.sequence > ping.sequence,
        );
        if (!next) continue;
        const startBar = candleData.find((candle) =>
          marketDay(candle.time * 1000) === marketDay(Date.parse(ping.time)),
        );
        const endBar = candleData.find((candle) =>
          marketDay(candle.time * 1000) === marketDay(Date.parse(next.time)),
        );
        if (!startBar || !endBar || startBar.time === endBar.time) continue;
        const line = chart.addSeries(LineSeries, {
          color: "#f2c94c",
          lineWidth: 2,
          lineStyle: 2,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        });
        line.setData([
          { time: startBar.time as UTCTimestamp, value: ping.price },
          { time: endBar.time as UTCTimestamp, value: next.price },
        ].sort((a, b) => Number(a.time) - Number(b.time)));
      }

      if (sma20Data.length > 0) {
        const s = chart.addSeries(LineSeries, {
          color: "#f59e0b",
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        s.setData(sma20Data.map(point => ({ ...point, time: point.time as UTCTimestamp })));
      }
      if (sma50Data.length > 0) {
        const s = chart.addSeries(LineSeries, {
          color: "#8b5cf6",
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        s.setData(sma50Data.map(point => ({ ...point, time: point.time as UTCTimestamp })));
      }
      if (ema12Data.length > 0) {
        const s = chart.addSeries(LineSeries, {
          color: "#06b6d4",
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        s.setData(ema12Data.map(point => ({ ...point, time: point.time as UTCTimestamp })));
      }
      if (bollingerData && bollingerData.upper.length > 0) {
        const upperSeries = chart.addSeries(LineSeries, {
          color: "#ec4899",
          lineWidth: 1,
          lineStyle: 2,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        const lowerSeries = chart.addSeries(LineSeries, {
          color: "#ec4899",
          lineWidth: 1,
          lineStyle: 2,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        upperSeries.setData(bollingerData.upper.map(point => ({ ...point, time: point.time as UTCTimestamp })));
        lowerSeries.setData(bollingerData.lower.map(point => ({ ...point, time: point.time as UTCTimestamp })));
      }

      chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
        visibleLogicalRangeRef.current = range;
      });
      if (visibleLogicalRangeRef.current) {
        chart.timeScale().setVisibleLogicalRange(visibleLogicalRangeRef.current);
      } else {
        chart.timeScale().fitContent();
      }
      chartRef.current = chart;
    };

    init();

    const handleResize = () => {
      if (chartRef.current && chartContainerRef.current) {
        chartRef.current.applyOptions({ width: chartContainerRef.current.clientWidth });
      }
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelled = true;
      window.removeEventListener("resize", handleResize);
      if (chartRef.current) {
        visibleLogicalRangeRef.current = chartRef.current.timeScale().getVisibleLogicalRange();
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [candleData, sma20Data, sma50Data, ema12Data, bollingerData, pingState.data.pings, symbol]);

  const toggleIndicator = (key: keyof typeof indicators) => {
    setIndicators((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <AppShell>
      <MarketDataStatus {...quote} onRetry={() => quote.refetch()} />
      <MarketDataStatus isLoading={isLoading} isError={historyError} hasData={history.length > 0} asOf={history.at(-1)?.date} onRetry={() => refreshHistory()} label="Son mum zamanı" />
      <PageHeader
        title="Teknik Grafik"
        subtitle={`${stockName} (${symbol}) - Candlestick & İndikatörler`}
      />

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === "Enter" && searchInput) {
                navigate({ to: "/grafik", search: { symbol: searchInput } });
              }
            }}
            placeholder="Hisse kodu girin..."
            aria-label="Hisse kodu girin"
            className="w-full bg-secondary/60 border border-border rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-primary/40"
          />
        </div>

        <div className="flex gap-1 flex-wrap">
          {["THYAO", "ASELS", "GARAN", "AKBNK", "KCHOL", "EREGL"].map((s) => (
            <button
              key={s}
              onClick={() => {
                setSearchInput(s);
                navigate({ to: "/grafik", search: { symbol: s } });
              }}
              className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                symbol === s
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-secondary border-border hover:bg-secondary/80"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-6 p-4 rounded-xl bg-card border border-border">
        <div>
          <div className="text-sm text-muted-foreground">{stockName}</div>
          <div className="text-3xl font-bold">
            {priceLoading ? "…" : hasData ? `${price.toFixed(2)} TL` : "Fiyat alınamadı"}
          </div>
        </div>
        <div
          className={`flex items-center gap-1 text-lg font-semibold ${
            changePercent >= 0
              ? "text-[color:var(--success)]"
              : "text-destructive"
          }`}
        >
          {changePercent >= 0 ? (
            <TrendingUp className="w-5 h-5" />
          ) : (
            <TrendingDown className="w-5 h-5" />
          )}
          {changePercent >= 0 ? "+" : ""}
          {hasData ? `${changePercent.toFixed(2)}%` : "—"}
        </div>
      </div>

      <div className="flex flex-wrap gap-4">
        <div className="flex gap-1 bg-secondary/60 rounded-lg p-1">
          {([
            ["1d", "1G"], ["5d", "5G"], ["1mo", "1A"], ["3mo", "3A"],
            ["6mo", "6A"], ["1y", "1Y"], ["2y", "2Y"],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              onClick={() => {
                setRange(value);
                if (value === "1d") setInterval("5m");
                else if (value === "5d") setInterval("15m");
                else setInterval("1d");
              }}
              className={`px-3 py-1.5 text-xs rounded-md font-medium transition-colors ${
                range === value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-1.5 text-xs text-muted-foreground">
          Mum aralığı
          <select aria-label="Mum aralığı" value={interval} onChange={(event) => setInterval(event.target.value as typeof interval)} className="bg-transparent text-foreground">
            <option value="5m" disabled={range !== "1d"}>5 dk</option>
            <option value="15m" disabled={range !== "5d"}>15 dk</option>
            <option value="60m" disabled={range !== "5d"}>60 dk</option>
            <option value="1d">1 gün</option>
          </select>
        </label>
        <div className="flex gap-1 flex-wrap">
          {[
            { key: "sma20" as const, label: "SMA 20", color: "text-[#f59e0b]" },
            { key: "sma50" as const, label: "SMA 50", color: "text-[#8b5cf6]" },
            { key: "ema12" as const, label: "EMA 12", color: "text-[#06b6d4]" },
            { key: "bollinger" as const, label: "Bollinger", color: "text-[#ec4899]" },
            { key: "rsi" as const, label: "RSI", color: "text-[#06b6d4]" },
            { key: "williamsR" as const, label: "Williams %R", color: "text-[#b49af6]" },
          ].map((ind) => (
            <button
              key={ind.key}
              onClick={() => toggleIndicator(ind.key)}
              className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                indicators[ind.key]
                  ? `bg-secondary border-primary/40 ${ind.color}`
                  : "bg-secondary/40 border-border text-muted-foreground hover:bg-secondary"
              }`}
            >
              {ind.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-card border border-border p-4 overflow-hidden">
        {isLoading ? (
          <div className="h-[500px] flex items-center justify-center text-muted-foreground">
            Yükleniyor...
          </div>
        ) : candleData.length === 0 ? (
          <div className="h-[500px] flex items-center justify-center text-muted-foreground">
            Veri bulunamadı
          </div>
        ) : (
          <div ref={chartContainerRef} className="w-full" />
        )}
      </div>

      {indicators.rsi && rsiData.length > 0 && (
        <div className="rounded-xl bg-card border border-border p-4">
          <div className="flex items-center justify-between text-sm font-semibold mb-2">
            <span>RSI (14)</span>
            <span className="text-xs text-muted-foreground">30 / 70</span>
          </div>
          <div className="h-[120px]">
            <div className="relative h-full">
              <div className="absolute inset-0 flex items-center" style={{ top: "30%" }}>
                <div className="w-full border-t border-dashed border-red-500/50" />
              </div>
              <div className="absolute inset-0 flex items-center" style={{ top: "70%" }}>
                <div className="w-full border-t border-dashed border-green-500/50" />
              </div>
              <svg
                width="100%"
                height="100%"
                viewBox={`0 0 ${rsiData.length * 3} 100`}
                preserveAspectRatio="none"
              >
                <polyline
                  points={rsiData
                    .map(
                      (d: { value: number }, i: number) =>
                        `${i * 3},${100 - d.value}`,
                    )
                    .join(" ")}
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
          </div>
        </div>
      )}
      {indicators.williamsR && williamsRData.length > 0 && (
        <div className="rounded-xl bg-card border border-border p-4">
          <div className="flex items-center justify-between text-sm font-semibold mb-2">
            <span>Williams %R (14)</span>
            <span className="text-xs text-muted-foreground">−20 / −80</span>
          </div>
          <div className="relative h-[120px]">
            <div className="absolute inset-0 border-t border-dashed border-border" style={{ top: "20%" }} />
            <div className="absolute inset-0 border-t border-dashed border-border" style={{ top: "80%" }} />
            <svg
              width="100%"
              height="100%"
              viewBox={`0 0 ${williamsRData.length * 3} 100`}
              preserveAspectRatio="none"
              role="img"
              aria-label="Williams %R 14 göstergesi, -100 ile 0 arasında"
            >
              <polyline
                points={williamsRData
                  .map((point, index) => `${index * 3},${-point.value}`)
                  .join(" ")}
                fill="none"
                stroke="#b49af6"
                strokeWidth="1.5"
              />
            </svg>
            <span className="absolute right-0 -top-2 text-[10px] text-muted-foreground">0</span>
            <span className="absolute right-0 top-[17%] text-[10px] text-muted-foreground">−20</span>
            <span className="absolute right-0 top-[77%] text-[10px] text-muted-foreground">−80</span>
            <span className="absolute right-0 bottom-0 text-[10px] text-muted-foreground">−100</span>
          </div>
        </div>
      )}
      <div className="rounded-xl bg-card border border-border p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold">Ping arşivi <span className="text-xs text-muted-foreground">{authLoading ? "hesap bilgisi yükleniyor" : user ? "hesap kapsamı · sunucu eşitlemesi doğrulanmadı" : "bu cihazda · misafir, eşitlenmiyor"}</span></div>
          <form className="flex gap-2" onSubmit={async (event) => {
            event.preventDefault();
            const name = newSeriesName.trim();
            if (name && await pingState.store.addSeries(name)) setNewSeriesName("");
          }}>
            <input aria-label="Yeni ping seri adı" value={newSeriesName} onChange={(event) => setNewSeriesName(event.target.value)} maxLength={32} className="w-36 bg-secondary border border-border rounded-lg px-2 py-1 text-xs" placeholder="Seri adı" />
            <button type="submit" className="rounded-lg border border-border px-3 py-1 text-xs">+ Seri</button>
          </form>
        </div>
        {pingState.issue && <p role="alert" className="text-xs text-destructive">{pingState.issue}</p>}
        {pingState.data.series.length > 0 && (
          <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {pingState.data.series.map((series) => (
              <form key={series.id} className="flex gap-1" onSubmit={async (event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                await pingState.store.renameSeries(series.id, String(form.get("name")));
              }}>
                <input name="name" aria-label={`${series.name} seri adı`} defaultValue={series.name} maxLength={32} className="w-28 bg-secondary border border-border rounded-lg px-2 py-1 text-xs" />
                <button type="submit" aria-label={`${series.name} serisini yeniden adlandır`} className="rounded-lg border border-border px-2 py-1 text-xs">Adı kaydet</button>
              </form>
            ))}
          </div>
          <form className="flex flex-wrap gap-2" onSubmit={async (event) => {
            event.preventDefault();
            const formElement = event.currentTarget;
            const form = new FormData(formElement);
            const inputTime = String(form.get("time"));
            const inputPrice = Number(form.get("price"));
            if (!inputTime || !Number.isFinite(inputPrice) || inputPrice <= 0) return;
            const saved = await pingState.store.addPing({
              seriesId: String(form.get("seriesId")),
              symbol,
              time: new Date(inputTime).toISOString(),
              price: inputPrice,
            });
            if (saved) formElement.reset();
          }}>
            <select name="seriesId" aria-label="Ping serisi" className="bg-secondary border border-border rounded-lg px-2 py-1 text-xs">
              {pingState.data.series.map((series) => <option key={series.id} value={series.id}>{series.name}</option>)}
            </select>
            <input name="time" aria-label="Ping zamanı" type="datetime-local" required className="bg-secondary border border-border rounded-lg px-2 py-1 text-xs" />
            <input name="price" aria-label="Ping fiyatı" type="number" min="0.01" step="any" required placeholder="Fiyat" className="w-24 bg-secondary border border-border rounded-lg px-2 py-1 text-xs" />
            <button type="submit" className="rounded-lg border border-primary/50 px-3 py-1 text-xs text-primary">Ping ekle</button>
          </form>
          </div>
        )}
        {pingState.data.pings.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs"><thead><tr className="text-left text-muted-foreground"><th className="py-2">İşaret</th><th>Saat</th><th>Fiyat</th><th>Sonraki ping</th><th></th></tr></thead><tbody>
              {pingState.data.pings.filter((ping) => ping.symbol === symbol).sort((a, b) => a.seriesId.localeCompare(b.seriesId) || a.sequence - b.sequence).map((ping) => {
                const series = pingState.data.series.find((item) => item.id === ping.seriesId);
                const next = pingState.data.pings.find((candidate) => candidate.seriesId === ping.seriesId && candidate.symbol === ping.symbol && candidate.sequence === ping.sequence + 1);
                const difference = next ? compareChartPings(ping, next) : null;
                const durationMinutes = difference ? Math.round(Math.abs(difference.elapsedMilliseconds) / 60_000) : null;
                return <tr key={ping.id} className="border-t border-border"><td className="py-2">{series?.name} {String(ping.sequence).padStart(2, "0")}</td><td>{new Date(ping.time).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}</td><td>{ping.price.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td><td>{next && difference ? `${String(next.sequence).padStart(2, "0")} · ${next.price.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · ${formatPingDifference(difference.priceDelta, difference.percentDelta)} · ${durationMinutes} dk` : "—"}</td><td className="text-right"><button aria-label="Ping sil" onClick={() => pingState.store.removePing(ping.id)} className="text-muted-foreground">Sil</button></td></tr>;
              })}
            </tbody></table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
