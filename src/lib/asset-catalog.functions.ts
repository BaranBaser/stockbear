import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assetKinds, assetPriceUnit, assetSessionsPerYear, supportsCatalogAI } from "./asset-catalog";

export const searchAssetCatalog = createServerFn({ method: "GET" })
  .validator(z.object({
    query: z.string().max(120),
    kind: z.enum(assetKinds).optional(),
    page: z.number().int().min(0).max(500).default(0),
    size: z.number().int().min(1).max(30).default(24),
  }))
  .handler(async ({ data }) => {
    const { searchAssets } = await import("./asset-catalog.server");
    return searchAssets(data.query, data.kind, data.page, data.size);
  });

export const readCatalogAsset = createServerFn({ method: "GET" })
  .validator(z.string().max(160))
  .handler(async ({ data }) => {
    const { getAsset } = await import("./asset-catalog.server");
    return getAsset(data);
  });

export const resolveAnalysisAsset = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string().max(160).optional(), symbol: z.string().max(120).optional() }))
  .handler(async ({ data }) => {
    const { getAsset, resolveAnalysisSymbol } = await import("./asset-catalog.server");
    if (!data.id) return resolveAnalysisSymbol(data.symbol ?? "THYAO");
    const asset = getAsset(data.id);
    return asset ? [asset] : [];
  });

export const readAssetQuote = createServerFn({ method: "GET" })
  .validator(z.string().max(160))
  .handler(async ({ data }) => (await import("./asset-history.server")).loadAssetQuote(data));

export const readAssetHistory = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string().max(160), range: z.enum(["5d", "1mo", "3mo", "6mo", "1y", "2y", "5y"]) }))
  .handler(async ({ data }) => {
    const { loadAssetHistory } = await import("./asset-history.server");
    return loadAssetHistory(data.id, data.range);
  });

export const analyzeCatalogAsset = createServerFn({ method: "GET" })
  .validator(z.string().max(160))
  .handler(async ({ data: id }) => {
    const { getAsset } = await import("./asset-catalog.server");
    const asset = getAsset(id);
    if (!asset || !supportsCatalogAI(asset)) return { status: "unsupported" } as const;
    const { loadAssetHistory } = await import("./asset-history.server");
    const history = await loadAssetHistory(id, "2y");
    if (history.status !== "ready" || history.points.length < 50) return { status: "unavailable" } as const;
    const { runAIEngine } = await import("./ml.engine");
    const points = history.points.slice(-252);
    const sessionsPerYear = assetSessionsPerYear(asset);
    const analysis = await runAIEngine(points, asset.symbol, 252, history.currency, sessionsPerYear);
    return { status: "ready", analysis, source: history.source, samples: points.length,
      asOf: points.at(-1)!.date, unit: assetPriceUnit(asset), sessionsPerYear } as const;
  });

export const scanCatalogSignals = createServerFn({ method: "GET" })
  .validator(z.object({
    universe: z.enum(["all", "nasdaq", "nyse", ...assetKinds]),
    query: z.string().max(120),
    page: z.number().int().min(0).max(500),
  }))
  .handler(async ({ data }) => {
    const { loadCatalogSignalPage } = await import("./catalog-signals.server");
    return loadCatalogSignalPage(data);
  });

export const compareCatalogAssets = createServerFn({ method: "GET" })
  .validator(z.array(z.string().max(160)).min(1).max(4))
  .handler(async ({ data }) => {
    const { getAsset } = await import("./asset-catalog.server");
    const { loadAssetHistory } = await import("./asset-history.server");
    return Promise.all([...new Set(data)].map(async (id) => ({
      id, asset: getAsset(id), history: await loadAssetHistory(id, "3mo"),
    })));
  });
