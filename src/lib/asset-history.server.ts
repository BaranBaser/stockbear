import { getAsset } from "./asset-catalog.server";
import { createYahooClient, parseHistory, parseQuote } from "./market-feed";

const load = createYahooClient();

export async function loadAssetHistory(id: string, range: string) {
  const asset = getAsset(id);
  if (!asset?.providerSymbol || !asset.currency) return { status: "unsupported" } as const;
  try {
    const chart = await load(asset.providerSymbol, range);
    const quote = parseQuote(chart, asset.providerSymbol);
    if (quote.currency !== asset.currency) return { status: "unavailable" } as const;
    if (asset.market === "NASDAQ" && !["NMS", "NGM", "NCM", "NAS"].includes(String(chart.meta.exchangeName))) {
      return { status: "unavailable" } as const;
    }
    // The provider may include a still-open daily candle. Keep completed days only.
    const today = new Date().toISOString().slice(0, 10);
    const points = parseHistory(chart).filter(({ date }) => date.slice(0, 10) < today);
    if (points.length < 2) return { status: "unavailable" } as const;
    return { status: "ready", points, currency: quote.currency, source: quote.source } as const;
  } catch {
    return { status: "unavailable" } as const;
  }
}
