import { getAsset } from "./asset-catalog.server";
import { validateAssetProviderIdentity } from "./asset-provider-identity";
import { createYahooClient, MarketSymbolMismatch, parseCompletedHistory, parseQuote } from "./market-feed";

const load = createYahooClient();

async function loadAssetChart(id: string, range: string) {
  const asset = getAsset(id);
  if (!asset?.providerSymbol) return { status: "unsupported" } as const;
  try {
    const chart = await load(asset.providerSymbol, range);
    const quote = parseQuote(chart, asset.providerSymbol);
    const identity = validateAssetProviderIdentity(asset, chart.meta);
    if (!identity.valid) return { status: "unavailable", reason: identity.reason } as const;
    return { status: "ready", chart, quote: { ...quote, currency: identity.currency ?? quote.currency } } as const;
  } catch (error) {
    return { status: "unavailable", reason: error instanceof MarketSymbolMismatch ? "symbol_mismatch" : undefined } as const;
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
    if (points.length < 2) return { status: "unavailable", reason: undefined } as const;
    return { status: "ready", points, currency: quote.currency, source: quote.source } as const;
  } catch {
    return { status: "unavailable", reason: undefined } as const;
  }
}
