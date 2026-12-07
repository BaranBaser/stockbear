import active from "./catalog-active.json";
import seed from "./catalog-seed.json";

export const catalogNotice = "Pay kataloğu resmî listeyle doğrulanmadı.";

export type Share = {
  id: string;
  companyId: string | null;
  symbol: string;
  name: string;
  shareClass: string | null;
  market: string | null;
  sector: string | null;
  currency: string | null;
  status: "unverified" | "active" | "suspended" | "delisted";
  yahooSymbol: string | null;
  aliases: { symbol: string; from: string | null; until: string }[];
  firstSeen: string | null;
};

export type Snapshot = {
  source: string;
  date: string;
  hash: string;
  referenceHash: string;
  shares: Share[];
  changes: { id: string; before: Share | null; after: Share }[];
};

const classes: Record<string, string> = {
  ISATR: "A",
  ISBTR: "B",
  ISCTR: "C",
  ISKUR: "Kurucu",
};
const oldCodes: Record<string, Share["aliases"]> = {
  QNBTR: [{ symbol: "QNBFB", from: null, until: "2024-10-31" }],
};
const bootstrap: Share[] = Object.entries(seed).map(([symbol, title]) => ({
  id: `legacy:${symbol}`,
  companyId:
    classes[symbol] ? "kap:2425" : null,
  symbol,
  name: title ?? symbol,
  shareClass: classes[symbol] ?? null,
  market: null,
  sector: null,
  currency: null,
  status: "unverified",
  yahooSymbol: null,
  aliases: oldCodes[symbol] ?? [],
  firstSeen: null,
}));

const { snapshot } = active as { snapshot: Snapshot | null };
export const catalogDate = snapshot?.date ?? null;
export const catalogSource = snapshot?.source ?? "https://www.kap.org.tr/";
const catalog = snapshot?.shares ?? bootstrap;
export const shares = catalog.filter(({ status }) => status !== "delisted");
const byCode = new Map(shares.map((share) => [share.symbol, share]));

export function normalizeSearch(text: string) {
  return text
    .trim()
    .toLowerCase()
    .replaceAll("ı", "i")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

export const findShare = (symbol: string) =>
  byCode.get(normalizeSearch(symbol).toUpperCase());

// Resolve a persisted bare code only when its complete known history identifies one pay.
export function resolveStoredShare(
  symbol: string,
  rows: readonly Share[] = catalog,
) {
  const exactId = rows.find((row) => row.id === symbol);
  if (exactId) return exactId.status === "delisted" ? undefined : exactId;
  const code = normalizeSearch(symbol).toUpperCase();
  // Eski arayüz KOZAA'yı KOZAL'ın şirket adıyla gösteriyordu. Kaydın niyeti belirsiz.
  if (code === "KOZAA" || code === "KOZAL") return undefined;
  if (!snapshot && rows === catalog) return byCode.get(code);
  const candidates = rows.filter(
    (row) =>
      row.symbol === code || row.aliases.some((alias) => alias.symbol === code),
  );
  const share = candidates.length === 1 ? candidates[0] : undefined;
  return share?.status === "delisted" ? undefined : share;
}

export function storedShareKey(symbol: string) {
  const share = findShare(symbol);
  return share && share.status !== "unverified" ? share.id : symbol;
}

export const reviewLabel = "Eşleşme incelenmeli";

export function searchShares(query: string) {
  const term = normalizeSearch(query);
  const code = term.toUpperCase();
  return shares
    .filter(
      (row) =>
        row.symbol.includes(code) ||
        normalizeSearch(row.name).includes(term) ||
        row.aliases.some((alias) => alias.symbol.includes(code)),
    )
    .sort((a, b) => {
      const rank = (row: Share) =>
        row.symbol === code
          ? 0
          : row.aliases.some((alias) => alias.symbol === code)
            ? 1
            : 2;
      return rank(a) - rank(b);
    });
}
