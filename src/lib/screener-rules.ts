import { compareDecimal, comparePercentChange } from "./decimal";

export function isWithinChangeRange(
  changePercent: number,
  minimum: number,
  maximum: number,
): boolean {
  return minimum <= maximum && changePercent >= minimum && changePercent <= maximum;
}

export function isNear52WeekLow(price: number | string, low52: number | string): boolean {
  return compareDecimal(low52, 0) > 0 && compareDecimal(price, low52) >= 0 &&
    comparePercentChange(low52, price, 15) < 0;
}

export function isNear52WeekHigh(price: number | string, high52: number | string): boolean {
  return compareDecimal(high52, 0) > 0 && compareDecimal(price, high52) <= 0 &&
    comparePercentChange(high52, price, -15) > 0;
}

export function format52WeekRange(low52: number, high52: number): string {
  const format = (value: number) =>
    new Intl.NumberFormat("tr-TR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  const low = low52 > 0 ? format(low52) : "—";
  const high = high52 > 0 ? format(high52) : "—";
  return `${low} / ${high}`;
}

export function rankTopMovers<T extends { symbol: string; changePercent: number }>(
  rows: readonly T[],
  direction: "gainers" | "losers",
  limit = 10,
): T[] {
  const matches = rows.filter((row) =>
    direction === "gainers" ? row.changePercent > 0 : row.changePercent < 0,
  );
  return matches
    .sort((a, b) =>
      direction === "gainers"
        ? b.changePercent - a.changePercent || a.symbol.localeCompare(b.symbol)
        : a.changePercent - b.changePercent || a.symbol.localeCompare(b.symbol),
    )
    .slice(0, limit);
}
