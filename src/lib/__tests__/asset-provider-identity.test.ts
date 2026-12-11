import { describe, expect, it } from "vitest";
import { getAsset } from "../asset-catalog.server";
import { validateAssetProviderIdentity } from "../asset-provider-identity";
import { MarketSymbolMismatch, parseQuote } from "../market-feed";

describe("Yahoo catalog identity", () => {
  const istanbul = { currency: "TRY", exchangeName: "IST", fullExchangeName: "Istanbul", instrumentType: "EQUITY" };
  const nasdaq = { currency: "USD", exchangeName: "NMS", fullExchangeName: "NasdaqGS", instrumentType: "EQUITY" };
  const aapl = getAsset("equity:XNAS:AAPL")!;

  it.each([
    ["equity:XNAS:AAPL", nasdaq],
    ["equity:XNAS:QQQ", { ...nasdaq, exchangeName: "NGM", fullExchangeName: "NasdaqGM", instrumentType: "ETF" }],
    ["endeks:XU100", { ...istanbul, exchangeName: undefined, fullExchangeName: "Borsa İstanbul", instrumentType: "INDEX" }],
    ["endeks:COMP", { ...nasdaq, exchangeName: "NIM", fullExchangeName: "Nasdaq GIDS", instrumentType: "INDEX" }],
    ["endeks:SPX", { ...nasdaq, exchangeName: "SNP", fullExchangeName: "SNP", instrumentType: "INDEX" }],
    ["metal:COMEX:GC", { ...nasdaq, exchangeName: "CMX", fullExchangeName: "COMEX", instrumentType: "FUTURE" }],
    ["metal:NYMEX:PL", { ...nasdaq, exchangeName: "NYM", fullExchangeName: "NY Mercantile", instrumentType: "FUTURE" }],
    ["kripto:KRAKEN:BTCUSD", { ...nasdaq, exchangeName: "CCC", fullExchangeName: "CCC", instrumentType: "CRYPTOCURRENCY" }],
    ["doviz:YAHOO:USD/TRY", { ...istanbul, currency: "TL", exchangeName: "CCY", fullExchangeName: "CCY", instrumentType: "CURRENCY" }],
  ])("accepts verified provider aliases for %s", (id, meta) => {
    expect(validateAssetProviderIdentity(getAsset(id)!, meta)).toEqual({
      valid: true,
      currency: meta.currency === "TL" ? "TRY" : meta.currency,
    });
  });

  it("quarantines contradictory, missing and mismatched provider identity", () => {
    expect(validateAssetProviderIdentity(aapl, { ...nasdaq, currency: "TRY" })).toEqual({ valid: false, reason: "currency_mismatch" });
    expect(validateAssetProviderIdentity(aapl, { ...nasdaq, currency: undefined })).toEqual({ valid: false, reason: "currency_mismatch" });
    expect(validateAssetProviderIdentity(aapl, { ...nasdaq, exchangeName: "NYQ" })).toEqual({ valid: false, reason: "exchange_mismatch" });
    expect(validateAssetProviderIdentity(aapl, { ...nasdaq, fullExchangeName: "Istanbul" })).toEqual({ valid: false, reason: "exchange_mismatch" });
    expect(validateAssetProviderIdentity(aapl, { ...nasdaq, instrumentType: "ETF" })).toEqual({ valid: false, reason: "instrument_mismatch" });
    expect(() => parseQuote({ meta: { symbol: "NVDA" } }, "AAPL")).toThrow(MarketSymbolMismatch);
  });
});
