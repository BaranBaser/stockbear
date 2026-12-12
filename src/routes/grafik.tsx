import type { IChartApi, LogicalRange, SeriesMarker, UTCTimestamp } from "lightweight-charts";
import { MarketDataStatus } from "@/components/MarketDataStatus";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Search, TrendingUp, TrendingDown } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { AppShell, PageHeader } from "@/components/AppShell";
import { fetchStockHistory } from "@/lib/ai.functions";
import { stocks } from "@/lib/market-data";
import { useLivePrice } from "@/lib/useLivePrice";
import { z } from "zod";
import { calcRSI, calcWilliamsR } from "@/lib/ml.engine";
import { useAuth } from "@/lib/useAuth";
import { compareChartPings, drawingTools, getChartPingSuccessor, useChartPings, type DrawingTool, type DrawingAnchor } from "@/lib/chart-pings";
import { moveChartSelection } from "@/lib/chart-keyboard";
import { createDrawingLayer } from "@/lib/chart-drawing-layer";
import { findDrawingIntersections, type DrawingIntersection } from "@/lib/chart-intersections";
import { findConfirmedBreakouts, findConfirmedEngulfingPatterns, findConfirmedPivots } from "@/lib/confirmed-pivots";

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
  const [drawingTool, setDrawingTool] = useState<DrawingTool>();
  const [drawingColor, setDrawingColor] = useState("#f2c94c");
  const [drawingStart, setDrawingStart] = useState<DrawingAnchor>();
  const [showDrawings, setShowDrawings] = useState(true);
  const [drawingIssue, setDrawingIssue] = useState<string>();
  const drawingBusy = useRef(false);
  const drawingLayerRef = useRef<ReturnType<typeof createDrawingLayer>>(null);
  const visibleDrawings = useRef<typeof pingState.data.drawings>([]);
  const drawings = useMemo(() => pingState.data.drawings.filter((item) => item.symbol === symbol), [pingState.data.drawings, symbol]);

  useEffect(() => {
    setDrawingTool(undefined);
    setDrawingStart(undefined);
    setDrawingIssue(undefined);
  }, [symbol, pingScope, range, interval]);

  useEffect(() => {
    visibleDrawings.current = showDrawings ? drawings : [];
    drawingLayerRef.current?.setDrawings(visibleDrawings.current);
  }, [drawings, showDrawings]);

  const drawingStore = pingState.store;
  const captureDrawing = useCallback(async (anchor: DrawingAnchor) => {
    if (!drawingTool || authLoading || drawingBusy.current) return;
    if ((drawingTool === "trend" || drawingTool === "rectangle") && !drawingStart) {
      setDrawingStart(anchor);
      return;
    }
    if (drawingStart?.time === anchor.time) {
      setDrawingIssue("İkinci nokta farklı bir mumda olmalıdır.");
      return;
    }
    drawingBusy.current = true;
    try {
      const saved = await drawingStore.addDrawing({
        symbol, tool: drawingTool, color: drawingColor, name: drawingTools[drawingTool],
        anchors: drawingStart ? [drawingStart, anchor] : [anchor],
      });
      if (saved) {
        setDrawingStart(undefined);
        setDrawingTool(undefined);
        setDrawingIssue(undefined);
      }
    } finally {
      drawingBusy.current = false;
    }
  }, [authLoading, drawingColor, drawingStart, drawingStore, drawingTool, symbol]);
  const captureDrawingRef = useRef(captureDrawing);
  useEffect(() => { captureDrawingRef.current = captureDrawing; }, [captureDrawing]);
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

  const resolveAnchorTime = useMemo(() => {
    const barsByTime = new Map(candleData.map((bar) => [bar.time, bar.time as UTCTimestamp]));
    const barsByDay = interval === "1d"
      ? new Map(candleData.map((bar) => [marketDay(bar.time * 1000), bar.time as UTCTimestamp]))
      : undefined;
    return (date: string) => {
      const milliseconds = Date.parse(date);
      const seconds = Math.floor(milliseconds / 1000);
      const exact = barsByTime.get(seconds);
      if (exact !== undefined) return exact;
      if (barsByDay) return barsByDay.get(marketDay(milliseconds));
      let left = 0;
      let right = candleData.length;
      while (left < right) {
        const middle = Math.floor((left + right) / 2);
        if (candleData[middle].time <= seconds) left = middle + 1;
        else right = middle;
      }
      const prior = candleData[left - 1]?.time;
      if (prior === undefined || seconds - prior >= Number.parseInt(interval, 10) * 60) return undefined;
      return marketDay(prior * 1000) === marketDay(milliseconds) ? prior as UTCTimestamp : undefined;
    };
  }, [candleData, interval]);
  const intersections = useMemo(() => showDrawings ? findDrawingIntersections(
    drawings, candleData.map((bar) => bar.time), resolveAnchorTime,
    interval === "1d" ? 86400 : Number.parseInt(interval, 10) * 60,
  ) : [], [candleData, drawings, interval, resolveAnchorTime, showDrawings]);
  const navigateToIntersection = (intersection: DrawingIntersection) => {
    const scale = chartRef.current?.timeScale();
    const visible = scale?.getVisibleLogicalRange();
    if (!scale || !visible) return;
    const halfWidth = (visible.to - visible.from) / 2;
    scale.setVisibleLogicalRange({ from: intersection.x - halfWidth, to: intersection.x + halfWidth });
    setInspectedTime(candleData[Math.round(intersection.x)]?.time);
  };
  const sourceBars = useMemo(() => new Map(
    history.map((bar) => [Math.floor(Date.parse(bar.date) / 1000), bar]),
  ), [history]);
  const [inspectedTime, setInspectedTime] = useState<number>();
  const inspectedBar = sourceBars.get(inspectedTime ?? NaN) ?? history.at(-1);

  const closes = useMemo(() => history.map((p: { close: number }) => p.close), [history]);
  const confirmedPivots = useMemo(() => findConfirmedPivots(history), [history]);
  const confirmedBreakouts = useMemo(() => findConfirmedBreakouts(history), [history]);
  const confirmedPatterns = useMemo(() => findConfirmedEngulfingPatterns(history), [history]);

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
    let cleanupPointer: (() => void) | undefined;

    const init = async () => {
      const { createChart, CandlestickSeries, LineSeries, createSeriesMarkers } = await import("lightweight-charts");

      if (cancelled || !chartContainerRef.current) return;

      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }

      const chart = createChart(chartContainerRef.current, {
        width: chartContainerRef.current.clientWidth,
        height: 420 + 125 * (Number(rsiData.length > 0) + Number(williamsRData.length > 0)),
        layout: { background: { color: "transparent" }, textColor: "#7f8897" },
        grid: { vertLines: { color: "rgba(127, 136, 151, 0.17)" }, horzLines: { color: "rgba(127, 136, 151, 0.17)" } },
        crosshair: { mode: 0 },
        timeScale: { timeVisible: interval !== "1d", borderColor: "#7f8897" },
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
      const inspect = ({ time }: { time?: unknown }) => {
        if (typeof time === "number") setInspectedTime(time);
      };
      chart.subscribeCrosshairMove(inspect);
      const drawingLayer = createDrawingLayer(resolveAnchorTime);
      candleSeries.attachPrimitive(drawingLayer.primitive);
      drawingLayerRef.current = drawingLayer;
      drawingLayer.setDrawings(visibleDrawings.current);
      chart.subscribeClick(inspect);
      const container = chartContainerRef.current;
      let pressed: { id: number; x: number; y: number } | undefined;
      const pointerDown = (event: PointerEvent) => {
        pressed = event.isPrimary && event.button === 0
          ? { id: event.pointerId, x: event.clientX, y: event.clientY }
          : undefined;
      };
      const pointerCancel = () => { pressed = undefined; };
      const pointerUp = (event: PointerEvent) => {
        const start = pressed;
        pressed = undefined;
        if (start?.id !== event.pointerId || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 7) return;
        const bounds = container.querySelector("canvas")?.getBoundingClientRect();
        if (!bounds) return;
        const x = event.clientX - bounds.left;
        const y = event.clientY - bounds.top;
        if (x < 0 || y < 0 || x >= bounds.width || y >= bounds.height) return;
        const time = chart.timeScale().coordinateToTime(x);
        if (typeof time !== "number") return;
        const bar = sourceBars.get(time);
        const price = candleSeries.coordinateToPrice(y);
        if (!bar || price === null || price <= 0) return;
        let selected: DrawingAnchor = { price, time: bar.date };
        let closest = 13;
        for (const ping of pingState.data.pings) {
          if (ping.symbol !== symbol || resolveAnchorTime(ping.time) !== time) continue;
          const pingY = candleSeries.priceToCoordinate(ping.price);
          if (pingY === null) continue;
          const distance = Math.abs(pingY - y);
          if (distance < closest) {
            selected = { price: ping.price, time: ping.time, pingId: ping.id };
            closest = distance;
          }
        }
        void captureDrawingRef.current(selected);
      };
      container.addEventListener("pointerdown", pointerDown, true);
      container.addEventListener("pointerup", pointerUp, true);
      container.addEventListener("pointercancel", pointerCancel, true);
      cleanupPointer = () => {
        container.removeEventListener("pointerdown", pointerDown, true);
        container.removeEventListener("pointerup", pointerUp, true);
        container.removeEventListener("pointercancel", pointerCancel, true);
      };

      let paneIndex = 0;
      for (const { data, title, color, minValue, maxValue, guides } of [
        { data: rsiData, title: "RSI (14)", color: "#06b6d4", minValue: 0, maxValue: 100, guides: [30, 70] },
        { data: williamsRData, title: "Williams %R (14)", color: "#b49af6", minValue: -100, maxValue: 0, guides: [-80, -20] },
      ]) {
        if (!data.length) continue;
        const series = chart.addSeries(LineSeries, {
          title,
          color,
          priceLineVisible: false,
          autoscaleInfoProvider: () => ({ priceRange: { minValue, maxValue } }),
        }, ++paneIndex);
        series.setData(data.map((point) => ({ ...point, time: point.time as UTCTimestamp })));
        chart.panes()[paneIndex].setStretchFactor(1);
        for (const price of guides) {
          series.createPriceLine({ price, color: "#7f8897", lineStyle: 2, axisLabelVisible: true });
        }
      }
      chart.panes()[0].setStretchFactor(3.4);

      createSeriesMarkers(
        candleSeries,
        [
          ...confirmedPivots.map((pivot): SeriesMarker<UTCTimestamp> => ({
            id: `pivot-${pivot.kind}-${pivot.time}-${pivot.confirmedAt}`,
            time: pivot.time as UTCTimestamp,
            position: "atPriceMiddle",
            price: pivot.price,
            shape: pivot.kind === "support" ? "arrowUp" : "arrowDown",
            color: pivot.kind === "support" ? "#22c55e" : "#ef4444",
            text: pivot.kind === "support" ? "D" : "R",
            size: 1,
          })),
          ...confirmedBreakouts.map((breakout): SeriesMarker<UTCTimestamp> => ({
            id: `breakout-${breakout.kind}-${breakout.time}`,
            time: breakout.time as UTCTimestamp,
            position: breakout.kind === "up" ? "aboveBar" : "belowBar",
            color: breakout.kind === "up" ? "#22c55e" : "#ef4444",
            shape: breakout.kind === "up" ? "arrowUp" : "arrowDown",
            text: breakout.kind === "up" ? "K+" : "K−",
            size: 1,
          })),
          ...confirmedPatterns.map((pattern): SeriesMarker<UTCTimestamp> => ({
            id: `pattern-${pattern.kind}-${pattern.time}`,
            time: pattern.time as UTCTimestamp,
            position: pattern.kind === "bullish-engulfing" ? "belowBar" : "aboveBar",
            color: pattern.kind === "bullish-engulfing" ? "#60a5fa" : "#f97316",
            shape: "circle",
            text: pattern.kind === "bullish-engulfing" ? "Yutan+" : "Yutan−",
            size: 1,
          })),
          ...pingState.data.pings
          .filter((ping) => ping.symbol === symbol)
          .flatMap((ping): SeriesMarker<UTCTimestamp>[] => {
            const time = resolveAnchorTime(ping.time);
            if (time === undefined) return [];
            return [{
              id: ping.id,
              time,
              position: "atPriceMiddle",
              price: ping.price,
              shape: "circle",
              color: "#f2c94c",
              text: String(ping.sequence),
              size: 1,
            }];
          }),
        ],
      );
      const orderedPings = pingState.data.pings
        .filter((ping) => ping.symbol === symbol)
        .sort((a, b) => a.seriesId.localeCompare(b.seriesId) || a.sequence - b.sequence);
      for (const ping of orderedPings) {
        const next = getChartPingSuccessor(orderedPings, ping);
        if (!next) continue;
        const startTime = resolveAnchorTime(ping.time);
        const endTime = resolveAnchorTime(next.time);
        if (startTime === undefined || endTime === undefined || startTime === endTime) continue;
        const line = chart.addSeries(LineSeries, {
          color: "#f2c94c",
          lineWidth: 2,
          lineStyle: 2,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        });
        line.setData([
          { time: startTime, value: ping.price },
          { time: endTime, value: next.price },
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

      const zoomKey = ["stockbear:chart:zoom:v1", symbol, range, interval].join(":");
      if (!visibleLogicalRangeRef.current) {
        try {
          const saved = JSON.parse(localStorage.getItem(zoomKey) ?? "null");
          if (saved && Number.isFinite(saved.from) && Number.isFinite(saved.to) && saved.from < saved.to) {
            visibleLogicalRangeRef.current = saved;
          }
        } catch {
          // Browser storage may be unavailable.
        }
      }
      if (visibleLogicalRangeRef.current) {
        chart.timeScale().setVisibleLogicalRange(visibleLogicalRangeRef.current);
      } else {
        chart.timeScale().fitContent();
      }
      chart.timeScale().subscribeVisibleLogicalRangeChange((visible) => {
        visibleLogicalRangeRef.current = visible;
        if (!visible) return;
        try {
          localStorage.setItem(zoomKey, JSON.stringify(visible));
        } catch {
          // In-memory viewport preservation remains available.
        }
      });
      chartRef.current = chart;
    };

    init();

    const handleResize = () => {
      if (chartRef.current && chartContainerRef.current) {
        chartRef.current.applyOptions({ width: chartContainerRef.current.clientWidth });
      }
    };
    const observer = new ResizeObserver(handleResize);
    observer.observe(chartContainerRef.current);

    return () => {
      cancelled = true;
      observer.disconnect();
      cleanupPointer?.();
      drawingLayerRef.current = null;
      if (chartRef.current) {
        visibleLogicalRangeRef.current = chartRef.current.timeScale().getVisibleLogicalRange();
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [candleData, sma20Data, sma50Data, ema12Data, bollingerData, rsiData, williamsRData, range, interval, pingState.data.pings, symbol, sourceBars, resolveAnchorTime, confirmedPivots, confirmedBreakouts, confirmedPatterns]);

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
      <Link to="/analiz" search={{ symbol }} className="inline-flex rounded-lg border border-border px-3 py-2 text-sm text-primary hover:border-primary/40">
        Ayrıntılı hisse analizine dön
      </Link>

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
            {priceLoading ? "…" : hasData && quote.data ? `${(quote.data.decimalText?.regularMarketPrice ?? String(price)).replace(".", ",")} ${quote.data.currency}` : "Fiyat alınamadı"}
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
          {hasData ? `${String(changePercent).replace(".", ",")}%` : "—"}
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

      <section className="rounded-xl bg-card border border-border p-4 space-y-3" aria-label="Grafik çizim araçları">
        <div className="flex flex-wrap gap-2 items-center">
          {(Object.entries(drawingTools) as [DrawingTool, string][]).map(([tool, label]) => (
            <button type="button" key={tool} aria-pressed={drawingTool === tool}
              disabled={!pingState.ready || authLoading || candleData.length === 0}
              onClick={() => { setDrawingStart(undefined); setDrawingTool(drawingTool === tool ? undefined : tool); setDrawingIssue(undefined); }}
              className="rounded border border-border px-3 py-2 text-sm aria-pressed:bg-primary aria-pressed:text-primary-foreground disabled:opacity-50">{label}</button>
          ))}
          <label className="inline-flex items-center gap-2 text-sm">Renk <input type="color" value={drawingColor} onChange={(event) => setDrawingColor(event.target.value)} /></label>
          <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={showDrawings} onChange={(event) => setShowDrawings(event.target.checked)} /> Çizimleri göster</label>
        </div>
        {drawingTool && <div className="text-sm text-muted-foreground" role="status">{drawingStart ? "İkinci" : "İlk"} noktayı fiyat grafiğinde seçin.</div>}
        {drawingTool && inspectedBar && (
          <form className="flex flex-wrap items-end gap-2 text-sm" onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const time = String(fields.get("time"));
            const price = Number(fields.get("price"));
            if (Number.isFinite(price) && price > 0) void captureDrawing({ time, price });
          }}>
            <label className="grid gap-1">Mum zamanı
              <select key={inspectedBar.date} name="time" defaultValue={inspectedBar.date} className="max-w-full rounded border border-border bg-background px-2 py-1">
                {history.map((bar) => <option key={bar.date} value={bar.date}>{bar.date}</option>)}
              </select>
            </label>
            <label className="grid gap-1">Fiyat
              <input key={inspectedBar.date} required name="price" type="number" step="any" min="0" defaultValue={inspectedBar.decimalText?.close ?? inspectedBar.close} className="w-32 rounded border border-border bg-background px-2 py-1" />
            </label>
            <button type="submit" className="rounded border border-border px-3 py-1">Noktayı ekle</button>
          </form>
        )}
        {drawingIssue && <p className="text-sm text-destructive" role="alert">{drawingIssue}</p>}
        {pingState.issue && <p className="text-sm text-destructive" role="alert">{pingState.issue}</p>}
        {drawings.length > 0 && <ul className="space-y-2" aria-label="Kayıtlı çizimler">
          {drawings.map((item) => <li key={item.id} className="flex flex-wrap items-center gap-2 text-sm">
            <span>{drawingTools[item.tool]} · {item.name}</span>
            <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => {
              event.preventDefault();
              const values = new FormData(event.currentTarget);
              void pingState.store.updateDrawing(item.id, { name: String(values.get("name")), color: String(values.get("color")) });
            }}>
              <input aria-label={"Çizim adı: " + item.name} name="name" required maxLength={64} defaultValue={item.name} className="w-32 rounded border border-border bg-background px-2 py-1" />
              <input type="color" aria-label={"Çizim rengi: " + item.name} name="color" defaultValue={item.color} />
              <button type="submit" className="rounded border border-border px-2 py-1">Kaydet</button>
            </form>
            <button type="button" onClick={() => { void pingState.store.removeDrawing(item.id); }} className="rounded border border-border px-2 py-1">Çizimi sil</button>
          </li>)}
        </ul>}
        {intersections.length > 0 && <div>
          <h3 className="text-sm font-semibold">Çizim kesişimleri</h3>
          <ul className="mt-1 max-h-40 space-y-1 overflow-y-auto" aria-label="Çizim kesişimleri">
            {intersections.map((intersection, index) => <li key={index}>
              <button type="button" className="text-left text-sm underline" onClick={() => navigateToIntersection(intersection)}>
                {intersection.first} / {intersection.second} · {intersection.kind === "cross" ? "Kesişme" : "Temas"} · {new Date(intersection.time * 1000).toISOString()} · {String(intersection.price)}
              </button>
            </li>)}
          </ul>
        </div>}
      </section>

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
          <>
            <p className="mb-2 text-xs text-muted-foreground">
              Destek/direnç işaretleri iki sonraki mumla; K+/K− kırılım işaretleri ise 20 önceki seans aralığını aşan kapanışla doğrulanır. Kısmi son mum işaretlenmez.
            </p>
            {inspectedBar && (
              <div className="mb-2 flex flex-wrap gap-x-3 gap-y-1 break-all text-xs tabular-nums" role="status" aria-live="polite" aria-label="Seçili mum bilgileri">
                <time dateTime={inspectedBar.date}>Kaynak zamanı: {inspectedBar.date}</time>
                {inspectedBar.partial && <span>Tamamlanmamış mum</span>}
                {[
                  ["Açılış", inspectedBar.decimalText?.open ?? inspectedBar.open],
                  ["Yüksek", inspectedBar.decimalText?.high ?? inspectedBar.high],
                  ["Düşük", inspectedBar.decimalText?.low ?? inspectedBar.low],
                  ["Kapanış", inspectedBar.decimalText?.close ?? inspectedBar.close],
                  ["Hacim", inspectedBar.volumeMissing ? undefined : inspectedBar.decimalText?.volume ?? inspectedBar.volume],
                ].map(([label, value]) => <span key={label}>{label}: {value ?? "—"}</span>)}
              </div>
            )}
            <div
              ref={chartContainerRef}
              className="w-full"
              role="group"
              aria-label="Fiyat grafiği. Mumlar arasında gezinmek için sol ve sağ ok tuşlarını kullanın; ilk ve son muma gitmek için Home ve End tuşlarına basın."
              tabIndex={0}
              onKeyDown={(event) => {
                const nextTime = moveChartSelection(history.map((bar) => Math.floor(Date.parse(bar.date) / 1000)), inspectedTime, event.key);
                if (nextTime !== undefined) {
                  event.preventDefault();
                  setInspectedTime(nextTime);
                }
              }}
            />
          </>
        )}
      </div>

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
              label: String(form.get("label") ?? "").trim() || undefined,
              note: String(form.get("note") ?? "").trim() || undefined,
              side: (String(form.get("side") ?? "") || undefined) as "buy" | "sell" | undefined,
            });
            if (saved) formElement.reset();
          }}>
            <select name="seriesId" aria-label="Ping serisi" className="bg-secondary border border-border rounded-lg px-2 py-1 text-xs">
              {pingState.data.series.map((series) => <option key={series.id} value={series.id}>{series.name}</option>)}
            </select>
            <input name="time" aria-label="Ping zamanı" type="datetime-local" required className="bg-secondary border border-border rounded-lg px-2 py-1 text-xs" />
            <input name="price" aria-label="Ping fiyatı" type="number" min="0.01" step="any" required placeholder="Fiyat" className="w-24 bg-secondary border border-border rounded-lg px-2 py-1 text-xs" />
            <input name="label" aria-label="Ping etiketi" maxLength={64} placeholder="Etiket" className="w-28 bg-secondary border border-border rounded-lg px-2 py-1 text-xs" />
            <input name="note" aria-label="Ping notu" maxLength={240} placeholder="Not" className="w-36 bg-secondary border border-border rounded-lg px-2 py-1 text-xs" />
            <select name="side" aria-label="Ping yön etiketi" defaultValue="" className="bg-secondary border border-border rounded-lg px-2 py-1 text-xs"><option value="">Yön yok</option><option value="buy">Alış</option><option value="sell">Satış</option></select>
            <button type="submit" className="rounded-lg border border-primary/50 px-3 py-1 text-xs text-primary">Ping ekle</button>
          </form>
          </div>
        )}
        {pingState.data.pings.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs"><thead><tr className="text-left text-muted-foreground"><th className="py-2">İşaret</th><th>Saat</th><th>Fiyat</th><th>Sonraki ping</th><th>Etiket / not</th><th></th></tr></thead><tbody>
              {pingState.data.pings.filter((ping) => ping.symbol === symbol).sort((a, b) => a.seriesId.localeCompare(b.seriesId) || a.sequence - b.sequence).map((ping) => {
                const series = pingState.data.series.find((item) => item.id === ping.seriesId);
                const next = getChartPingSuccessor(pingState.data.pings, ping);
                const difference = next ? compareChartPings(ping, next) : null;
                const durationMinutes = difference ? Math.round(Math.abs(difference.elapsedMilliseconds) / 60_000) : null;
                const linkOptions = pingState.data.pings.filter((candidate) => candidate.seriesId === ping.seriesId && candidate.symbol === ping.symbol && candidate.sequence > ping.sequence).sort((a, b) => a.sequence - b.sequence);
                return <tr key={ping.id} className="border-t border-border"><td className="py-2">{series?.name} {String(ping.sequence).padStart(2, "0")}</td><td>{new Date(ping.time).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}</td><td>{ping.price.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td><td><div>{next && difference ? `${String(next.sequence).padStart(2, "0")} · ${next.price.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · ${formatPingDifference(difference.priceDelta, difference.percentDelta)} · ${durationMinutes} dk` : "—"}</div><select aria-label={`${series?.name ?? "Ping"} ${ping.sequence} bağlantı hedefi`} value={ping.nextPingId ?? ""} onChange={(event) => void pingState.store.updatePing(ping.id, { nextPingId: event.target.value || undefined })} className="mt-1 max-w-36 rounded border border-border bg-background"><option value="">Sıradaki otomatik</option>{linkOptions.map((candidate) => <option key={candidate.id} value={candidate.id}>{String(candidate.sequence).padStart(2, "0")} · {candidate.label || candidate.price}</option>)}</select></td><td><form className="flex gap-1" onSubmit={(event) => { event.preventDefault(); const values = new FormData(event.currentTarget); void pingState.store.updatePing(ping.id, { label: String(values.get("label")) || undefined, note: String(values.get("note")) || undefined, side: (String(values.get("side")) || undefined) as "buy" | "sell" | undefined }); }}><input aria-label="Ping etiketi düzenle" name="label" maxLength={64} defaultValue={ping.label ?? ""} className="w-24 rounded border border-border bg-background px-1" /><input aria-label="Ping notu düzenle" name="note" maxLength={240} defaultValue={ping.note ?? ""} className="w-28 rounded border border-border bg-background px-1" /><select aria-label="Ping yön etiketi düzenle" name="side" defaultValue={ping.side ?? ""} className="rounded border border-border bg-background"><option value="">—</option><option value="buy">Alış</option><option value="sell">Satış</option></select><button type="submit" className="underline">Kaydet</button></form></td><td className="text-right"><button aria-label="Ping sil" onClick={() => pingState.store.removePing(ping.id)} className="text-muted-foreground">Sil</button></td></tr>;
              })}
            </tbody></table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
