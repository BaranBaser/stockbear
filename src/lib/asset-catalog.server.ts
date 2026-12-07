import { findShare, normalizeSearch, shares } from "./catalog";
import nasdaq from "./asset-data/nasdaq.json";
import { assetKinds, assetLabels, type Asset } from "./asset-catalog";
import { normalizeBistSymbol } from "./instruments";

const metalSource = "https://www.cmegroup.com/markets/metals/metals-product-guide";
const fxSource = "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html";
const phaseOne: Asset[] = [
  ...nasdaq.rows.map(([symbol, name, subtype]): Asset => ({
    id: "equity:XNAS:" + symbol, symbol, name, subtype,
    kind: subtype === "ETF" ? "byf" : "us_hisse",
    market: "NASDAQ", currency: "USD", date: nasdaq.date,
    source: nasdaq.source, providerSymbol: /^[A-Z0-9]+$/.test(symbol) ? symbol : null, status: "listed", aliases: [],
  })),
  {
    id: "kripto:KRAKEN:BTCUSD", kind: "kripto", symbol: "BTC", name: "Bitcoin",
    market: "Kraken", currency: "USD", date: "2026-12-06",
    source: "https://www.kraken.com/prices?pair=BTCUSD", providerSymbol: "BTC-USD",
    status: "listed", subtype: "Kripto spot", aliases: ["BTC/USD"],
  },
  {
    id: "fon:TR:TRMTCDWWWWW8", kind: "fon", symbol: "TCD", name: "Tacirler Portföy Değişken Fon",
    market: "Türkiye", currency: "TRY", date: "2026-12-06", isin: "TRMTCDWWWWW8",
    source: "https://kap.org.tr/tr/fon-bilgileri/genel/tcd-tacirler-portfoy-degisken-fon",
    providerSymbol: null, status: "listed", subtype: "Değişken fon", aliases: [],
  },
  {
    id: "eurobond:LUX:US900123DD96", kind: "eurobond", symbol: "US900123DD96", name: "Türkiye %6,5 20/09/2033",
    market: "Luxembourg Stock Exchange", currency: "USD", date: "2026-12-06", isin: "US900123DD96",
    source: "https://www.luxse.com/security/US900123DD96/342752",
    providerSymbol: null, status: "listed", subtype: "Devlet tahvili", aliases: [],
  },
  ...[
    ["GC", "Altın", "COMEX", "altin"], ["SI", "Gümüş", "COMEX", "gumus"],
    ["PL", "Platin", "NYMEX", ""], ["PA", "Paladyum", "NYMEX", "palladium"],
  ].map(([symbol, name, market, alias]): Asset => ({
    id: "metal:" + market + ":" + symbol, kind: "metal", symbol,
    name: name + " vadeli işlemleri", market, currency: "USD", date: "2026-12-06",
    source: metalSource, providerSymbol: symbol + "=F", status: "reference",
    subtype: "Vadeli kontrat · USD / troy ons", aliases: [alias],
  })),
  ...[
    ["EUR/USD", "Avro / ABD doları"], ["EUR/TRY", "Avro / Türk lirası"],
    ["EUR/GBP", "Avro / Sterlin"], ["EUR/JPY", "Avro / Japon yeni"],
    ["EUR/CHF", "Avro / İsviçre frangı"], ["USD/TRY", "ABD doları / Türk lirası"],
    ["GBP/TRY", "Sterlin / Türk lirası"], ["CHF/TRY", "İsviçre frangı / Türk lirası"],
  ].map(([symbol, name]): Asset => ({
    id: "doviz:ECB:" + symbol, kind: "doviz", symbol, name,
    market: "ECB", currency: symbol.split("/")[1], date: "2026-12-06",
    source: fxSource, providerSymbol: null, status: "reference",
    subtype: symbol.startsWith("EUR/") ? "Referans kur çifti" : "Referans kurlardan hesaplanabilir çapraz",
    aliases: [],
  })),
  ...[
    ["USD", "ABD doları"], ["EUR", "Avro"],
  ].map(([code, name]): Asset => ({
    id: "doviz:YAHOO:" + code + "/TRY", kind: "doviz", symbol: code + "/TRY",
    name: name + " / Türk lirası", market: "Döviz piyasası", currency: "TRY",
    source: "https://finance.yahoo.com/quote/" + code + "TRY%3DX/", date: null,
    providerSymbol: code + "TRY=X", status: "reference", subtype: "Piyasa kuru", aliases: [],
  })),
  ...[
    ["COMP", "Nasdaq Composite", "Nasdaq", "https://indexes.nasdaq.com/Index/Overview/COMP", "^IXIC"],
    ["SPX", "S&P 500", "S&P DJI", "https://www.spglobal.com/spdji/en/index-family/equity/us-equity/", "^GSPC"],
    ["XU100", "BIST 100", "Borsa İstanbul", "https://www.borsaistanbul.com/tr/endeks/xu100/bist-100", "XU100.IS"],
  ].map(([symbol, name, market, source, providerSymbol]): Asset => ({
    id: "endeks:" + symbol, kind: "endeks", symbol, name, market, source,
    currency: null, date: "2026-12-06", providerSymbol, status: "reference",
    subtype: "Endeks seviyesi · puan", aliases: [],
  })),
];

const assets: Asset[] = [
  ...shares.map((share): Asset => ({
    id: "bist_pay:XIST:" + share.id, kind: "bist_pay", symbol: share.symbol,
    name: share.name, market: "BIST", currency: share.currency ?? "TRY",
    source: "https://www.kap.org.tr/", date: null,
    providerSymbol: share.yahooSymbol ?? (normalizeBistSymbol(share.symbol) ? share.symbol + ".IS" : null),
    status: share.status === "unverified" ? "unverified" : "listed",
    subtype: share.shareClass, aliases: share.aliases.map(({ symbol }) => symbol),
  })),
  ...phaseOne,
];
const byId = new Map(assets.map((asset) => [asset.id, asset]));
const index = assets.map((asset) => {
  const share = asset.kind === "bist_pay" ? findShare(asset.symbol) : undefined;
  return { asset, code: normalizeSearch(asset.symbol), terms: normalizeSearch(
    [asset.name, asset.isin, asset.market, assetLabels[asset.kind], asset.subtype,
      asset.market === "NASDAQ" ? "ABD ABD hisseleri Amerika Birleşik Devletleri" : "",
      asset.kind === "bist_pay" ? "Türkiye" : "",
      ...asset.aliases, share?.status !== "unverified" ? share?.id : ""].join(" "),
  ) };
});
const counts = Object.fromEntries(assetKinds.map((kind) => [
  kind, assets.filter((asset) => asset.kind === kind).length,
]));

export function searchAssets(query: string, kind?: Asset["kind"], page = 0, size = 24, market?: string) {
  const term = normalizeSearch(query);
  const matching = index.filter(({ asset, code, terms }) =>
    (!kind || kind === asset.kind) && (!market || asset.market === market) &&
    (!term || code.includes(term) || terms.includes(term)),
  );
  const rank = (code: string) => code === term ? 0 : code.startsWith(term) ? 1 : 2;
  matching.sort((a, b) => rank(a.code) - rank(b.code) || a.code.localeCompare(b.code));
  return { rows: matching.slice(page * size, (page + 1) * size).map(({ asset }) => asset),
    total: matching.length, counts, nasdaqDate: nasdaq.date, version: nasdaq.hash };
}

export function getAsset(id: string) {
  return byId.get(id) ?? null;
}

export function resolveAnalysisSymbol(input: string) {
  const symbol = input.trim().toUpperCase();
  const exact = assets.filter((asset) => asset.symbol === symbol);
  if (exact.length) return exact;
  return assets.filter((asset) => asset.providerSymbol === symbol);
}
