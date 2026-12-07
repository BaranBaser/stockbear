import { describe, expect, it } from "vitest";
import { getAsset, resolveAnalysisSymbol, searchAssets } from "../asset-catalog.server";
import { shares } from "../catalog";
import { BIST_SYMBOLS, normalizeBistSymbol } from "../instruments";
import { catalogueSnapshotStatus } from "../asset-catalog";

describe("yatırım aracı kataloğu", () => {
  it("eski BIST giriş noktalarını arama kataloğuyla aynı evrenden besler", () => {
    expect(BIST_SYMBOLS).toEqual(shares.map(({ symbol }) => symbol));
    expect(normalizeBistSymbol("netgl.is")).toBe("NETGL");
    expect(normalizeBistSymbol("AAPL")).toBeNull();
  });
  it("BIST'i koruyup gerçek Nasdaq kayıtlarını aynı aramaya ekler", () => {
    expect(searchAssets("turkiye sinai").rows[0]?.symbol).toBe("TSKB");
    expect(searchAssets("QNBFB").rows[0]?.symbol).toBe("QNBTR");
    expect(searchAssets("AAPL").rows[0]).toMatchObject({
      id: "equity:XNAS:AAPL", market: "NASDAQ", currency: "USD",
    });
    expect(searchAssets("","bist_pay").total).toBe(614);
    expect(searchAssets("THYAO", "bist_pay").rows[0]).toMatchObject({ providerSymbol: "THYAO.IS", currency: "TRY" });
    expect(searchAssets("").total).toBeGreaterThanOrEqual(5_000);
  });

  it("tür filtresi ve sayfalama kullanır, katalogda fiyat isteği yapmaz", () => {
    const first = searchAssets("", "us_hisse");
    const second = searchAssets("", "us_hisse", 1);
    expect(first.rows).toHaveLength(24);
    const ids = new Set(first.rows.map(({ id }) => id));
    expect(second.rows.every(({ id, kind }) => !ids.has(id) && kind === "us_hisse")).toBe(true);
    const silver = searchAssets("gümüş").rows[0];
    expect(silver).toMatchObject({ symbol: "SI", currency: "USD", providerSymbol: "SI=F" });
    expect(getAsset(silver.id)?.subtype).toMatch(/Vadeli.*ons/);
    expect(searchAssets("gram gümüş").total).toBe(0);
    expect(searchAssets("gram altın").total).toBe(0);
  });

  it("resmî fon ve eurobond ISIN'lerini ve BTC'yi arar", () => {
    expect(searchAssets("TRMTCDWWWWW8", "fon").rows[0]?.symbol).toBe("TCD");
    expect(searchAssets("US900123DD96", "eurobond").rows[0]?.currency).toBe("USD");
    expect(searchAssets("bitcoin", "kripto").rows[0]?.symbol).toBe("BTC");
  });

  it("keeps dated Nasdaq snapshots and does not assign a date to undated reference records", () => {
    const nasdaq = searchAssets("AAPL");
    expect(nasdaq.rows[0]?.date).toBe(nasdaq.nasdaqDate);
    for (const id of ["fon:TR:TRMTCDWWWWW8", "metal:COMEX:GC", "endeks:COMP", "doviz:ECB:EUR/TRY"]) {
      expect(getAsset(id)?.date).toBeNull();
    }
  });

  it("reports missing, future or invalid dates as unknown and warns for old snapshots", () => {
    const clock = Date.parse("2026-12-07T12:00:00Z");
    expect(catalogueSnapshotStatus(null, clock)).toBe("unknown");
    expect(catalogueSnapshotStatus("2026-12-08", clock)).toBe("unknown");
    expect(catalogueSnapshotStatus("2026-11-31", clock)).toBe("unknown");
    expect(catalogueSnapshotStatus("2026-11-07", clock)).toBe("dated");
    expect(catalogueSnapshotStatus("2026-11-06", clock)).toBe("stale");
  });

  it.each([
    ["XU100.IS", "endeks:XU100"], ["^IXIC", "endeks:COMP"], ["^GSPC", "endeks:SPX"],
    ["USDTRY=X", "doviz:YAHOO:USD/TRY"], ["EURTRY=X", "doviz:YAHOO:EUR/TRY"],
    ["GC=F", "metal:COMEX:GC"], [" aapl ", "equity:XNAS:AAPL"],
    ["NVDA", "equity:XNAS:NVDA"], ["QQQ", "equity:XNAS:QQQ"], ["TCD", "fon:TR:TRMTCDWWWWW8"],
  ])("analiz sembolü %s için doğru kalıcı kimliği döndürür", (symbol, id) => {
    expect(resolveAnalysisSymbol(symbol).map((asset) => asset.id)).toEqual([id]);
  });

  it("çakışan referans ve piyasa kurlarını ayırır, bilinmeyen sembole varsayılan atamaz", () => {
    expect(resolveAnalysisSymbol("EUR/TRY").map(({ id }) => id)).toEqual([
      "doviz:ECB:EUR/TRY", "doviz:YAHOO:EUR/TRY",
    ]);
    expect(resolveAnalysisSymbol("THYAO.IS").map(({ symbol }) => symbol)).toEqual(["THYAO"]);
    expect(resolveAnalysisSymbol("XX-INEXISTENT")).toEqual([]);
  });
});
