import { assetPriceUnit, assetSessionsPerYear, supportsCatalogAI, type AssetKind } from "./asset-catalog";
import { searchAssets } from "./asset-catalog.server";
import { loadAssetHistory } from "./asset-history.server";
import { createResourceLoader } from "./http";
import { runSimpleTechnicalEngine } from "./ml.engine";
import { scanCatalogRows, type CatalogSignalResult } from "./technical-scan";

type Input = { universe: "all" | "nasdaq" | "nyse" | AssetKind; query: string; page: number };
type Signal = ReturnType<typeof runSimpleTechnicalEngine> & {
  asOf: string; source: string; unit: string | null; candles: number;
};
const pageSize = 12;

const loadPage = createResourceLoader(async (key: string) => {
  const { universe, query, page } = JSON.parse(key) as Input;
  const market = universe === "nasdaq" ? "NASDAQ" : universe === "nyse" ? "NYSE" : undefined;
  const kind = universe === "all" || universe === "nasdaq" || universe === "nyse" ? undefined : universe;
  const { rows, total } = searchAssets(query, kind, page, pageSize, market);
  const results = await scanCatalogRows(rows, async (asset): Promise<CatalogSignalResult<Signal>> => {
    if (!supportsCatalogAI(asset)) return { asset, status: "unsupported" };
    const history = await loadAssetHistory(asset.id, "6mo");
    if (history.status !== "ready") return { asset, status: history.status };
    if (history.points.length < 50) return { asset, status: "insufficient" };
    const analysis = runSimpleTechnicalEngine(history.points, asset.symbol, assetSessionsPerYear(asset));
    return { asset, status: "ready", signal: {
      ...analysis, asOf: history.points.at(-1)!.date, source: history.source,
      unit: assetPriceUnit(asset), candles: history.points.length,
    } };
  });
  return { results, page, total, hasNext: (page + 1) * pageSize < total };
}, 30_000, 3);

export const loadCatalogSignalPage = (input: Input) =>
  loadPage(JSON.stringify({ ...input, query: input.query.trim().toLowerCase() }));
