import { useEffect, useMemo, useRef, useState } from "react";
import type { IChartApi } from "lightweight-charts";
import type { HistoryPoint } from "@/lib/market-feed";
import { moveChartSelection } from "@/lib/chart-keyboard";
import { addCandles, candleSeriesData, candleTime } from "@/lib/ohlcv-chart";
import { CandleDetails } from "./CandleDetails";

export function OhlcvChart({ history, symbol }: { history: readonly HistoryPoint[]; symbol: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<number>();
  const [failed, setFailed] = useState(false);
  const bars = useMemo(() => new Map(history.map((bar) => [Number(candleTime(bar.date)), bar])), [history]);
  const inspected = bars.get(selected ?? NaN) ?? history.at(-1);

  useEffect(() => {
    const element = container.current;
    if (!element || !history.length) return;
    let active = true;
    let chart: IChartApi | undefined;
    setFailed(false);
    void import("lightweight-charts").then((charts) => {
      if (!active) return;
      chart = charts.createChart(element, {
        autoSize: true,
        height: 245,
        layout: { background: { color: "transparent" }, textColor: "#7f8897" },
        grid: { vertLines: { color: "#7f889728" }, horzLines: { color: "#7f889728" } },
      });
      addCandles(chart, charts, candleSeriesData(history));
      const inspect = ({ time }: { time?: unknown }) => {
        if (typeof time === "number") setSelected(time);
      };
      chart.subscribeCrosshairMove(inspect);
      chart.subscribeClick(inspect);
      chart.timeScale().fitContent();
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; chart?.remove(); };
  }, [history, symbol]);

  if (!inspected) return <p role="status">Kaynak mum bulunamadı.</p>;
  return (
    <section aria-label={symbol + " OHLCV grafiği"} className="min-w-0">
      <CandleDetails candle={inspected} />
      {failed && <p role="status">Mum grafiği yüklenemedi. Kaynak değerleri yukarıda gösteriliyor.</p>}
      <div
        ref={container}
        className="w-full"
        role="group"
        aria-label="Mumları incele. Sol ve sağ ok tuşlarıyla gezin, Home ve End ile ilk ve son muma gidin."
        tabIndex={0}
        onKeyDown={(event) => {
          const time = moveChartSelection([...bars.keys()], selected, event.key);
          if (time === undefined) return;
          event.preventDefault();
          setSelected(time);
        }}
      />
    </section>
  );
}
