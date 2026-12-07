import type { IChartApi, UTCTimestamp } from "lightweight-charts";
import { MarketDataStatus } from "@/components/MarketDataStatus";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, useRef, useEffect, useMemo } from "react";
import { Search, TrendingUp, TrendingDown } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { AppShell, PageHeader } from "@/components/AppShell";
import { SharePicker } from "@/components/SharePicker";
import { useCatalogAsset } from "@/hooks/use-asset-search";
import { assetPriceMismatchMessages, assetPriceUnit, supportsCatalogAI } from "@/lib/asset-catalog";
import { readAssetHistory } from "@/lib/asset-catalog.functions";
import { useWatchlist } from "@/lib/storage";
import type { HistoryPoint } from "@/lib/market-feed";
import { fetchStockHistory } from "@/lib/ai.functions";
import { calcRSISeries } from "@/lib/ml.engine";
import { stocks } from "@/lib/market-data";
import { useLivePrice } from "@/lib/useLivePrice";
import { z } from "zod";

const searchSchema = z.object({
  symbol: z.string().optional(),
  asset: z.string().max(160).optional(),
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

const emptyHistory: HistoryPoint[] = [];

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

function GrafikPage() {
  const { symbol = "THYAO", asset: assetId } = Route.useSearch();
  const navigate = useNavigate();
  const [range, setRange] = useState<"1mo" | "3mo" | "6mo" | "1y" | "2y">("6mo");
  const [indicators, setIndicators] = useState({
    sma20: true,
    sma50: false,
    ema12: false,
    bollinger: false,
    rsi: false,
    volume: false,
  });
  const [searchInput, setSearchInput] = useState(symbol);
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);

  const fetchHistory = useServerFn(fetchStockHistory);
  const fetchCatalogHistory = useServerFn(readAssetHistory);
  const { data: selected } = useCatalogAsset(assetId);
  const watch = useWatchlist();

  const legacyHistory = useQuery({
    queryKey: ["stock-history", symbol, range],
    queryFn: () => fetchHistory({ data: { symbol, range } }),
    enabled: !assetId,
    retry: false,
    staleTime: 300_000,
    throwOnError: false,
  });
  const catalog = useQuery({
    queryKey: ["catalog-history", assetId, range],
    queryFn: () => fetchCatalogHistory({ data: { id: assetId!, range } }),
    enabled: Boolean(assetId),
    retry: false,
    staleTime: 60_000,
  });
  const catalogData = catalog.data;
  const history = assetId
    ? (catalogData?.status === "ready" ? catalogData.points : emptyHistory)
    : (legacyHistory.data ?? emptyHistory);
  const isLoading = assetId ? catalog.isLoading : legacyHistory.isLoading;
  const historyError = assetId ? catalog.isError || catalogData?.status === "unavailable" : legacyHistory.isError;
  const refreshHistory = assetId ? catalog.refetch : legacyHistory.refetch;

  const quote = useLivePrice(symbol, !assetId);
  const { price, changePercent, isLoading: priceLoading, hasData } = quote;

  const stockName = useMemo(
    () => stocks.find((s) => s.symbol === symbol)?.name || symbol,
    [symbol],
  );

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
    return calcRSISeries(closes).flatMap((value, i) => value === null ? [] : [{
      time: Math.floor(new Date(history[i].date).getTime() / 1000),
      value,
    }]);
  }, [closes, history, indicators.rsi]);

  const volumeData = useMemo(() => indicators.volume ? history.flatMap((point) =>
    point.volume === null ? [] : [{
      time: Math.floor(new Date(point.date).getTime() / 1000) as UTCTimestamp,
      value: point.volume,
      color: point.close >= point.open ? "#22c55e66" : "#ef444466",
    }],
  ) : [], [history, indicators.volume]);

  useEffect(() => {
    if (!chartContainerRef.current || candleData.length === 0) return;

    let cancelled = false;

    const init = async () => {
      const { createChart, CandlestickSeries, HistogramSeries, LineSeries } = await import("lightweight-charts");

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
      if (volumeData.length) {
        const series = chart.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "volume" });
        series.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
        series.setData(volumeData);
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

      chart.timeScale().fitContent();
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
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [candleData, sma20Data, sma50Data, ema12Data, bollingerData, volumeData]);

  const toggleIndicator = (key: keyof typeof indicators) => {
    setIndicators((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <AppShell>
      {!assetId && <MarketDataStatus {...quote} onRetry={() => quote.refetch()} />}
      <MarketDataStatus isLoading={isLoading} isError={historyError} hasData={history.length > 0} asOf={history.at(-1)?.date} onRetry={() => refreshHistory()} label="Son tamamlanmış mum başlangıcı" />
      <PageHeader
        title="Teknik Grafik"
        subtitle={assetId
          ? (selected ? `${selected.name} (${selected.symbol}) · ${selected.market} · ${selected.kind === "endeks" ? "puan" : selected.currency ?? "—"}` : "Katalog varlığı")
          : `${stockName} (${symbol}) · Mum grafiği ve göstergeler`}
      />

      <SharePicker label="Grafik için yatırım aracı ara" onAsset={(asset) => void navigate({
        to: "/grafik", search: asset.kind === "bist_pay" ? { symbol: asset.symbol } : { asset: asset.id },
      })} />
      {!assetId && <div className="flex flex-wrap gap-3">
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
      </div>}

      {assetId ? <div className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
        {catalogData?.status === "ready" && selected && <p>
          Son tamamlanan günlük kapanış: {catalogData.points.at(-1)!.close.toLocaleString("tr-TR")} {selected.kind === "endeks" ? "puan" : catalogData.currency}
          {assetPriceUnit(selected) && ` / ${assetPriceUnit(selected)}`} · {catalogData.source}
        </p>}
        {catalogData?.status === "unsupported" && <p role="status">Bu varlık için bağlı fiyat geçmişi yok.</p>}
        {catalogData?.status === "unavailable" && catalogData.reason && <p role="status">{assetPriceMismatchMessages[catalogData.reason]}</p>}
        {selected && <div className="flex flex-wrap gap-3">
          <Link to="/analiz" search={{ asset: assetId }} className="underline">Analizi aç</Link>
          {supportsCatalogAI(selected) && <Link to="/ai" search={{ asset: assetId }} className="underline">AI analizini aç</Link>}
          <button className="underline" type="button" disabled={!watch.storage.ready || Boolean(watch.storage.issue)}
            onClick={() => watch.toggle(assetId)}>{watch.has(assetId) ? "Takipten çıkar" : "Takibe ekle"}</button>
        </div>}
      </div> : <div className="flex items-center gap-6 p-4 rounded-xl bg-card border border-border">
        <div>
          <div className="text-sm text-muted-foreground">{stockName}</div>
          <div className="text-3xl font-bold">
            {priceLoading ? "…" : hasData ? `${price.toFixed(2)} ${quote.data?.currency ?? "—"}` : "Fiyat alınamadı"}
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
      </div>}

      <div className="flex flex-wrap gap-4">
        <div className="flex gap-1 bg-secondary/60 rounded-lg p-1">
          {(["1mo", "3mo", "6mo", "1y", "2y"] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-3 py-1.5 text-xs rounded-md font-medium transition-colors ${
                range === r
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
        <div className="flex gap-1 flex-wrap">
          {[
            { key: "sma20" as const, label: "SMA 20", color: "text-[#f59e0b]" },
            { key: "sma50" as const, label: "SMA 50", color: "text-[#8b5cf6]" },
            { key: "ema12" as const, label: "EMA 12", color: "text-[#06b6d4]" },
            { key: "bollinger" as const, label: "Bollinger", color: "text-[#ec4899]" },
            { key: "rsi" as const, label: "RSI", color: "text-[#06b6d4]" },
            { key: "volume" as const, label: "Hacim", color: "text-[#06b6d4]" },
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
          <div ref={chartContainerRef} className="w-full" role="img" aria-label="Günlük mum grafiği" />
        )}
      </div>
      {indicators.volume && history.length > 0 && <p className="text-xs text-muted-foreground">
        Hacim bildirilen mumlar: {volumeData.length}/{history.length}. Eksik günlere çubuk eklenmez.
      </p>}

      {indicators.rsi && rsiData.length > 0 && (
        <div className="rounded-xl bg-card border border-border p-4">
          <div className="text-sm font-semibold mb-2">RSI (14)</div>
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
    </AppShell>
  );
}
