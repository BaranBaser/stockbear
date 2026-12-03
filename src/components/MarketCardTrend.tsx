import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkline } from "@/components/AppShell";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { fetchStockHistory } from "@/lib/ai.functions";

const day = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/Istanbul",
});
const amount = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 4 });

export function MarketCardTrend({
  symbol,
  name,
}: {
  symbol: string;
  name: string;
}) {
  const fetchHistory = useServerFn(fetchStockHistory);
  const { data, isPending } = useQuery({
    queryKey: ["home-market-history", symbol],
    queryFn: () => fetchHistory({ data: { symbol, range: "1mo" } }),
    staleTime: 300_000,
    retry: false,
  });
  const candles = data?.slice(-10);
  if (!candles || candles.length < 2) {
    return isPending ? (
      <span className="market-trend-placeholder animate-pulse" role="status">
        <span className="sr-only">Geçmiş fiyatlar yükleniyor</span>
      </span>
    ) : (
      <span className="market-trend-placeholder">Geçmiş veri yok</span>
    );
  }

  const first = candles[0];
  const last = candles[candles.length - 1];
  const summary = `${day.format(new Date(first.date))} ${amount.format(first.close)} → ${day.format(new Date(last.date))} ${amount.format(last.close)}`;
  const color =
    last.close > first.close
      ? "var(--success)"
      : last.close < first.close
        ? "var(--destructive)"
        : "var(--muted-foreground)";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className="market-tile-chart"
          role="img"
          tabIndex={0}
          aria-label={`${name} · Son ${candles.length} günlük mum kapanışı · ${summary}`}
        >
          <Sparkline
            data={candles.map(({ close }) => close)}
            color={color}
            height={30}
            width={84}
          />
        </span>
      </TooltipTrigger>
      <TooltipContent className="market-trend-tooltip">
        <strong>Son {candles.length} günlük mum kapanışı</strong>
        <div>{summary}</div>
      </TooltipContent>
    </Tooltip>
  );
}
