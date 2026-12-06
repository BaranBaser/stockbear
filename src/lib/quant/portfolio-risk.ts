type ClosingPrice = { date: string; close: number };
type Holding = { value: number; history: readonly ClosingPrice[] };

export function annualizedPortfolioVolatility(
  holdings: readonly Holding[],
  minimumReturns = 49,
): number | null {
  if (!holdings.length || holdings.some(({ value }) => !Number.isFinite(value) || value <= 0)) return null;
  const total = holdings.reduce((sum, { value }) => sum + value, 0);
  if (!Number.isFinite(total)) return null;

  const series = holdings.map(({ history }) => {
    const intervals = new Map<string, number>();
    const closes = [...history].sort((a, b) => a.date.localeCompare(b.date));
    for (let i = 1; i < closes.length; i++) {
      const start = closes[i - 1];
      const end = closes[i];
      const startDay = start.date.slice(0, 10);
      const endDay = end.date.slice(0, 10);
      if (startDay === endDay || start.close <= 0 || end.close <= 0) continue;
      const change = end.close / start.close - 1;
      if (Number.isFinite(change)) intervals.set(startDay + "/" + endDay, change);
    }
    return intervals;
  });
  const portfolioReturns = [];
  for (const day of series[0].keys()) {
    if (!series.every((returns) => returns.has(day))) continue;
    portfolioReturns.push(series.reduce((sum, returns, i) =>
      sum + (holdings[i].value / total) * returns.get(day)!, 0));
  }
  if (portfolioReturns.length < Math.max(2, minimumReturns)) return null;

  // Sample variance of weighted returns equals wᵀΣw for aligned observations.
  const n = portfolioReturns.length;
  const mean = portfolioReturns.reduce((sum, change) => sum + change, 0) / n;
  const variance = portfolioReturns.reduce((sum, change) => sum + (change - mean) ** 2, 0) / (n - 1);
  return Math.sqrt(variance * 252) * 100;
}
