import { expect, it } from "vitest";
import { assetPriceUnit, assetSessionsPerYear, supportsCatalogAI } from "../asset-catalog";
import { getAsset, searchAssets } from "../asset-catalog.server";
import { calcVolatility } from "../ml.engine";
import { scanCatalogRows, type CatalogSignalResult } from "../technical-scan";

it("keeps Nasdaq identity, includes BYFs and applies asset-specific conventions", () => {
  const apple = searchAssets("AAPL", undefined, 0, 1, "NASDAQ").rows[0];
  expect(apple).toMatchObject({ id: "equity:XNAS:AAPL", providerSymbol: "AAPL", currency: "USD" });
  expect(searchAssets("QQQ", "byf", 0, 1, "NASDAQ").rows[0]?.symbol).toBe("QQQ");
  expect(searchAssets("", undefined, 0, 1, "NYSE").total).toBe(0);
  const gold = getAsset("metal:COMEX:GC")!;
  const bitcoin = getAsset("kripto:KRAKEN:BTCUSD")!;
  const bond = getAsset("eurobond:LUX:US900123DD96")!;
  expect(assetPriceUnit(gold)).toBe("troy ons");
  expect(supportsCatalogAI(gold)).toBe(true);
  expect(assetSessionsPerYear(bitcoin)).toBe(365);
  expect(supportsCatalogAI(bond)).toBe(false);
  expect(calcVolatility([100, 105, 102], 365) / calcVolatility([100, 105, 102], 252))
    .toBeCloseTo(Math.sqrt(365 / 252), 10);
});

it("keeps all candidates in order, including failures and genuine BEKLE", async () => {
  const { rows } = searchAssets("", "us_hisse", 0, 12);
  let active = 0;
  let maxActive = 0;
  const output = await scanCatalogRows(rows, async (asset): Promise<CatalogSignalResult<"BEKLE">> => {
    active++;
    maxActive = Math.max(maxActive, active);
    await Promise.resolve();
    active--;
    if (asset.id === rows[0].id) throw Error("provider");
    if (asset.id === rows[1].id) return { asset, status: "insufficient" };
    return { asset, status: "ready", signal: "BEKLE" };
  });
  expect(maxActive).toBe(4);
  expect(output.map(({ asset }) => asset.id)).toEqual(rows.map(({ id }) => id));
  expect(output.slice(0, 3).map(({ status }) => status)).toEqual(["unavailable", "insufficient", "ready"]);
  expect(output[2]).toMatchObject({ signal: "BEKLE" });
});
