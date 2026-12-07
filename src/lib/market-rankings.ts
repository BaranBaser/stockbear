type Quote = { symbol: string; changePercent: number; volume: number | null };

export type MarketRanking = "gainers" | "losers" | "volume";

export function rankMarketQuotes<T extends Quote>(
  latestQuotes: readonly T[],
  ranking: MarketRanking,
): T[] {
  if (ranking === "volume") {
    return latestQuotes
      .flatMap((quote) => quote.volume === null ? [] : [{ quote, volume: quote.volume }])
      .sort((a, b) => b.volume - a.volume || a.quote.symbol.localeCompare(b.quote.symbol))
      .map(({ quote }) => quote);
  }

  const direction = ranking === "gainers" ? 1 : -1;
  return latestQuotes
    .filter(({ changePercent }) => direction * changePercent > 0)
    .sort((a, b) => direction * (b.changePercent - a.changePercent) || a.symbol.localeCompare(b.symbol));
}
