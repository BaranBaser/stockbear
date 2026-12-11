import { shares } from "./catalog";

export const BIST_SYMBOLS = shares.map(({ symbol }) => symbol);
const bistSymbolSet = new Set(BIST_SYMBOLS);

// Global & US Stocks + ETFs (NasDaq, S&P, Europe, Funds)
export const GLOBAL_SYMBOLS = [
  "AAPL",
  "MSFT",
  "GOOGL",
  "AMZN",
  "NVDA",
  "META",
  "TSLA",
  "NFLX",
  "AMD",
  "INTC",
  "QCOM",
  "AVGO",
  "CSCO",
  "ADBE",
  "CRM",
  "PEP",
  "KO",
  "MCD",
  "NKE",
  "JPM",
  "BAC",
  "V",
  "MA",
  "ASML",
  "SAP",
  "NVO",
  "LVMUY",
  "TTE",
  "SNY",
  "NVS",
  "BABA",
  "TSM",
  "SPY",
  "QQQ",
  "DIA",
  "IWM",
  "GLD",
  "SLV",
  "USO",
  "ARKK",
  "VTI",
  "VOO",
  "IBIT",
  "FBTC",
  "MSTR",
  "COIN",
];

export function normalizeBistSymbol(value: string): string | null {
  const symbol = value.trim().toUpperCase().replace(/\.IS$/, "");
  return bistSymbolSet.has(symbol) ? symbol : null;
}
