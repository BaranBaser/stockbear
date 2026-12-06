import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assetKinds } from "./asset-catalog";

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

export const readAssetHistory = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string().max(160), range: z.enum(["1mo", "3mo", "6mo", "1y", "2y", "5y"]) }))
  .handler(async ({ data }) => {
    const { loadAssetHistory } = await import("./asset-history.server");
    return loadAssetHistory(data.id, data.range);
  });
