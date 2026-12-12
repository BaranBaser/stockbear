import type { IChartApi, UTCTimestamp } from "lightweight-charts";
import type { HistoryPoint } from "./market-feed";

export const candleTime = (date: string) => Math.floor(Date.parse(date) / 1000) as UTCTimestamp;

export function candleSeriesData(history: readonly HistoryPoint[]) {
  return history.map(({ date, open, high, low, close }) => ({
    time: candleTime(date), open, high, low, close,
  }));
}

export function addCandles(chart: IChartApi, charts: typeof import("lightweight-charts"), data: ReturnType<typeof candleSeriesData>) {
  const series = chart.addSeries(charts.CandlestickSeries, {
    upColor: "#22c55e", borderUpColor: "#22c55e", wickUpColor: "#22c55e",
    downColor: "#ef4444", borderDownColor: "#ef4444", wickDownColor: "#ef4444",
  });
  series.setData(data);
  return series;
}

export function historyThroughSource(history: readonly HistoryPoint[], source: string) {
  const index = history.findIndex((candle) => candle.date === source && !candle.partial);
  return index < 0 ? [] : history.slice(0, index + 1);
}
