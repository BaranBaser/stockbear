export const assetKinds = [
  "bist_pay", "us_hisse", "fon", "byf", "kripto", "metal", "doviz", "endeks", "emtia", "eurobond",
] as const;
export type AssetKind = (typeof assetKinds)[number];

export const assetLabels: Record<AssetKind, string> = {
  bist_pay: "BIST", us_hisse: "ABD hisseleri", fon: "Fon", byf: "BYF",
  kripto: "Kripto", metal: "Metal", doviz: "Döviz", endeks: "Endeks",
  emtia: "Emtia", eurobond: "Eurobond",
};

export type Asset = {
  id: string;
  kind: AssetKind;
  symbol: string;
  name: string;
  market: string;
  currency: string | null;
  source: string;
  date: string | null;
  providerSymbol: string | null;
  status: "listed" | "unverified" | "reference";
  subtype: string | null;
  aliases: string[];
  isin?: string;
};

export function supportsCatalogAI(asset: Asset) {
  return asset.providerSymbol !== null && asset.currency !== null &&
    (asset.kind === "bist_pay" || asset.kind === "us_hisse" || asset.kind === "byf" ||
      asset.kind === "metal" || asset.kind === "kripto");
}

export function assetSessionsPerYear(asset: Asset): 252 | 365 {
  return asset.kind === "kripto" ? 365 : 252;
}

export function assetPriceUnit(asset: Asset) {
  if (asset.kind === "metal") return "troy ons";
  if (asset.kind === "kripto") return "birim";
  if (asset.kind === "bist_pay" || asset.kind === "us_hisse" || asset.kind === "byf") return "pay";
  return null;
}
