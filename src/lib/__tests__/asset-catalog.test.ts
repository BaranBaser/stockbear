import { describe, expect, it } from "vitest";
import { getAsset, searchAssets } from "../asset-catalog.server";

describe("yatırım aracı kataloğu", () => {
  it("BIST'i koruyup gerçek Nasdaq kayıtlarını aynı aramaya ekler", () => {
    expect(searchAssets("turkiye sinai").rows[0]?.symbol).toBe("TSKB");
    expect(searchAssets("QNBFB").rows[0]?.symbol).toBe("QNBTR");
    expect(searchAssets("AAPL").rows[0]).toMatchObject({
      id: "equity:XNAS:AAPL", market: "NASDAQ", currency: "USD",
    });
    expect(searchAssets("","bist_pay").total).toBe(614);
    expect(searchAssets("").total).toBeGreaterThanOrEqual(5_000);
  });

  it("tür filtresi ve sayfalama kullanır, katalogda fiyat isteği yapmaz", () => {
    const first = searchAssets("", "us_hisse");
    const second = searchAssets("", "us_hisse", 1);
    expect(first.rows).toHaveLength(24);
    const ids = new Set(first.rows.map(({ id }) => id));
    expect(second.rows.every(({ id, kind }) => !ids.has(id) && kind === "us_hisse")).toBe(true);
    const silver = searchAssets("gümüş").rows[0];
    expect(silver).toMatchObject({ symbol: "SI", currency: "USD", providerSymbol: null });
    expect(getAsset(silver.id)?.subtype).toMatch(/Vadeli.*ons/);
    expect(searchAssets("gram gümüş").rows[0]?.id).toBe(silver.id);
  });
});
