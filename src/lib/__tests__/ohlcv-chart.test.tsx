import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CandleDetails } from "@/components/CandleDetails";
import { candleSeriesData, historyThroughSource } from "../ohlcv-chart";
import type { HistoryPoint } from "../market-feed";

const source: HistoryPoint = {
  date: "2026-03-12T12:15:00.000Z",
  open: 100, high: 110, low: 99, close: 107, volume: 0,
  decimalText: { close: "107.0000000000000001", volume: "0" },
};

describe("shared OHLCV chart", () => {
  it("uses numeric prices for chart geometry and preserves source text in inspection", () => {
    expect(candleSeriesData([source])).toEqual([
      { time: Date.parse(source.date) / 1000, open: 100, high: 110, low: 99, close: 107 },
    ]);
    const markup = renderToStaticMarkup(<CandleDetails candle={source} />);
    expect(markup).toContain(source.date);
    expect(markup).toContain("107.0000000000000001");
    expect(markup).toContain("Hacim: 0");
    const missing = renderToStaticMarkup(<CandleDetails candle={{ ...source, partial: true, volumeMissing: true }} />);
    expect(missing).toContain("Hacim: —");
    expect(missing).toContain("Tamamlanmamış mum");
  });

  it("excludes later candles and requires the exact complete source candle", () => {
    const next = { ...source, date: "2026-03-13T12:15:00.000Z" };
    expect(historyThroughSource([source, next], source.date)).toEqual([source]);
    expect(historyThroughSource([source, next], "2026-03-12T12:00:00.000Z")).toEqual([]);
    expect(historyThroughSource([{ ...source, partial: true }], source.date)).toEqual([]);
  });
});
