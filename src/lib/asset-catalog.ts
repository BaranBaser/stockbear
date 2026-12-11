export const assetKinds = [
  "bist_pay", "us_hisse", "fon", "byf", "kripto", "metal", "doviz", "endeks", "emtia", "eurobond",
] as const;
export type AssetKind = (typeof assetKinds)[number];

export const assetPriceMismatchMessages = {
  currency_mismatch: "Sağlayıcı para birimi katalog kaydıyla uyuşmuyor.",
  exchange_mismatch: "Sağlayıcı borsası katalog kaydıyla doğrulanamadı.",
  symbol_mismatch: "Sağlayıcı sembolü katalog kaydıyla uyuşmuyor.",
  instrument_mismatch: "Sağlayıcının varlık türü katalog kaydıyla uyuşmuyor.",
} as const;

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
  /** Dated catalogue snapshot, separate from the provider's price time. */
  date: string | null;
  providerSymbol: string | null;
  status: "listed" | "unverified" | "reference";
  subtype: string | null;
  aliases: string[];
  isin?: string;
};

const dayMs = 86_400_000;
export const catalogueSnapshotMaxAgeDays = 30;

export function catalogueSnapshotStatus(date: string | null, now = Date.now()) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return "unknown";
  const day = Date.parse(date);
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== date || day > now) return "unknown";
  return Math.floor((now - day) / dayMs) > catalogueSnapshotMaxAgeDays ? "stale" : "dated";
}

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
