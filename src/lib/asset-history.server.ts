import { getAsset } from "./asset-catalog.server";
import { createYahooClient, parseCompletedHistory, parseQuote } from "./market-feed";

const load = createYahooClient();

async function loadAssetChart(id: string, range: string) {
  const asset = getAsset(id);
  if (!asset?.providerSymbol) return { status: "unsupported" } as const;
  try {
    const chart = await load(asset.providerSymbol, range);
    const quote = parseQuote(chart, asset.providerSymbol);
    if ((asset.currency && quote.currency !== asset.currency) ||
        (asset.market === "NASDAQ" && !["NMS", "NGM", "NCM", "NAS"].includes(String(chart.meta.exchangeName)))) {
      return { status: "unavailable" } as const;
    }
    return { status: "ready", chart, quote } as const;
  } catch {
    return { status: "unavailable" } as const;
  }
}

export async function loadAssetQuote(id: string) {
  const result = await loadAssetChart(id, "1d");
  return result.status === "ready" ? { status: "ready", quote: result.quote } as const : result;
}

export async function loadAssetHistory(id: string, range: string) {
  const result = await loadAssetChart(id, range);
  if (result.status !== "ready") return result;
  const { chart, quote } = result;
  try {
    const points = parseCompletedHistory(chart, quote.symbol);
    if (points.length < 2) return { status: "unavailable" } as const;
    return { status: "ready", points, currency: quote.currency, source: quote.source } as const;
  } catch {
    return { status: "unavailable" } as const;
  }
}
