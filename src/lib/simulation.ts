import { z } from "zod";
import { normalizeBistSymbol } from "./instruments";

export const INITIAL_CASH = 100_000;
export type SimState = {
  balance: number;
  day: number;
  portfolio: Record<string, { lots: number; avg: number }>;
  trades: {
    day: number;
    symbol: string;
    type: "AL" | "SAT";
    lots: number;
    price: number;
  }[];
  error: string | null;
};
export const initialSimulation = (): SimState => ({
  balance: INITIAL_CASH,
  day: 1,
  portfolio: {},
  trades: [],
  error: null,
});
const round = (n: number) => Math.round(n * 100) / 100;
const hash = (text: string) =>
  [...text].reduce(
    (h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0,
    2166136261,
  );

// Fictional scenario v1. No live quotes or random render-time values.
export function simulationSeries(symbol: string, day: number): number[] {
  if (
    !normalizeBistSymbol(symbol) ||
    !Number.isInteger(day) ||
    day < 0 ||
    day > 3650
  )
    throw new Error("Geçersiz simülasyon günü veya hisse.");
  let seed = hash(`stockbear-sim-v1:${symbol}`);
  let price = 100 + (seed % 400);
  const values = [price];
  for (let i = 1; i <= day; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    price = round(price * (1 + (seed / 4294967296 - 0.5) * 0.06));
    values.push(price);
  }
  return values;
}
export function simulationPrice(symbol: string, day: number) {
  return simulationSeries(symbol, day).at(-1)!;
}
export function simulationValue(state: SimState) {
  return round(
    Object.entries(state.portfolio).reduce(
      (sum, [symbol, position]) =>
        sum + simulationPrice(symbol, state.day) * position.lots,
      0,
    ),
  );
}
const quantity = z.number().finite().int().positive().max(1_000_000_000);
type Action =
  | { type: "reset" }
  | { type: "next" }
  | { type: "trade"; side: "AL" | "SAT"; symbol: string; lots: number };
export function simulationReducer(state: SimState, action: Action): SimState {
  if (action.type === "reset") return initialSimulation();
  if (action.type === "next")
    return state.day >= 3650
      ? { ...state, error: "Senaryo sınırına ulaşıldı." }
      : { ...state, day: state.day + 1, error: null };
  const parsed = quantity.safeParse(action.lots);
  const symbol = normalizeBistSymbol(action.symbol);
  if (!parsed.success || !symbol)
    return {
      ...state,
      error: "Geçerli bir BIST hissesi ve pozitif tam sayı adet girin.",
    };
  const lots = parsed.data;
  const price = simulationPrice(symbol, state.day);
  const amount = round(price * lots);
  const existing = state.portfolio[symbol];
  if (action.side === "AL" && amount > state.balance)
    return { ...state, error: "Yeterli nakit yok." };
  if (action.side === "SAT" && lots > (existing?.lots ?? 0))
    return { ...state, error: "Satış adedi eldeki adedi aşamaz." };
  const portfolio = { ...state.portfolio };
  if (action.side === "AL") {
    const newLots = (existing?.lots ?? 0) + lots;
    portfolio[symbol] = {
      lots: newLots,
      avg: ((existing?.avg ?? 0) * (existing?.lots ?? 0) + amount) / newLots,
    };
  } else if (existing.lots === lots) delete portfolio[symbol];
  else portfolio[symbol] = { ...existing, lots: existing.lots - lots };
  return {
    ...state,
    portfolio,
    balance: round(state.balance + (action.side === "AL" ? -amount : amount)),
    error: null,
    trades: [
      { day: state.day, symbol, type: action.side, lots, price },
      ...state.trades,
    ].slice(0, 1000),
  };
}
