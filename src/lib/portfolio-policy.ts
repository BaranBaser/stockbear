import { normalizeBistSymbol } from "./instruments";
import type { MarketQuote } from "./market-feed";
export function canValueTryPortfolio(
  items: readonly { symbol: string }[],
  quotes: Record<string, MarketQuote>,
) {
  return items.every(
    (item) =>
      Boolean(normalizeBistSymbol(item.symbol)) &&
      quotes[item.symbol]?.currency === "TRY",
  );
}
