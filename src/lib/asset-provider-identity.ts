import type { Asset } from "./asset-catalog";

const exchangeAliases: Record<string, readonly string[]> = {
  istanbul: ["IST", "XIST", "ISTANBUL", "BORSAISTANBUL"],
  nasdaq: ["NAS", "NMS", "NGM", "NCM", "XNAS", "NASDAQ", "NASDAQGS", "NASDAQGM", "NASDAQCM"],
  nasdaqIndex: ["NIM", "NASDAQGIDS"],
  spIndex: ["SNP", "SPDJI", "SPDOWJONESINDICES"],
  comex: ["CMX", "COMEX", "XCEC"],
  nymex: ["NYM", "NYMEX", "NYMERCANTILE", "XNYM"],
  currency: ["CCY"],
  crypto: ["CCC"],
};

const indexExchanges: Record<string, string> = {
  "^IXIC": "nasdaqIndex",
  "^GSPC": "spIndex",
  "XU100.IS": "istanbul",
};

const instrumentTypes: Partial<Record<Asset["kind"], readonly string[]>> = {
  bist_pay: ["EQUITY", "ETF"],
  us_hisse: ["EQUITY"],
  byf: ["ETF"],
  endeks: ["INDEX"],
  metal: ["FUTURE"],
  kripto: ["CRYPTOCURRENCY"],
  doviz: ["CURRENCY"],
};

function exchangeFor(asset: Asset): string | undefined {
  if (asset.kind === "endeks") return indexExchanges[asset.providerSymbol ?? ""];
  if (asset.kind === "bist_pay") return "istanbul";
  if (asset.market === "NASDAQ") return "nasdaq";
  if (asset.market === "COMEX") return "comex";
  if (asset.market === "NYMEX") return "nymex";
  if (asset.kind === "kripto") return "crypto";
  if (asset.kind === "doviz") return "currency";
}

function exchangeKey(value: unknown) {
  return typeof value === "string"
    ? value.normalize("NFKD").toUpperCase().replace(/[^A-Z0-9]/g, "")
    : "";
}

export function validateAssetProviderIdentity(asset: Asset, meta: Record<string, unknown>) {
  const reportedCurrency = typeof meta.currency === "string" ? meta.currency.trim() : "";
  const currency = reportedCurrency === "TL" ? "TRY" : reportedCurrency;
  if (asset.currency && currency !== asset.currency) {
    return { valid: false, reason: "currency_mismatch" } as const;
  }
  const exchange = exchangeFor(asset);
  const accepted = exchange ? exchangeAliases[exchange] : undefined;
  const code = exchangeKey(meta.exchangeName);
  const name = exchangeKey(meta.fullExchangeName);
  // An explicit code takes precedence over the display name. Reject conflicting known names too.
  const conflicts = Object.entries(exchangeAliases).some(([key, aliases]) =>
    key !== exchange && aliases.includes(name),
  );
  if (!accepted?.includes(code || name) || conflicts) {
    return { valid: false, reason: "exchange_mismatch" } as const;
  }
  if (!instrumentTypes[asset.kind]?.includes(exchangeKey(meta.instrumentType))) {
    return { valid: false, reason: "instrument_mismatch" } as const;
  }
  return { valid: true, currency: /^[A-Z]{3}$/.test(currency) ? currency : undefined } as const;
}
