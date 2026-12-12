export type PivotBar = {
  date: string;
  high: number;
  low: number;
  partial?: boolean;
};

export type ConfirmedPivot = {
  kind: "support" | "resistance";
  time: number;
  confirmedAt: number;
  price: number;
};

export type BreakoutBar = PivotBar & { close: number };
export type ConfirmedBreakout = {
  kind: "up" | "down";
  time: number;
  confirmedAt: number;
  price: number;
  boundary: number;
};

/** A close-only breakout is published on its completed source bar after the prior range is known. */
export function findConfirmedBreakouts(
  bars: readonly BreakoutBar[],
  lookback = 20,
): ConfirmedBreakout[] {
  if (!Number.isInteger(lookback) || lookback < 2) return [];
  const end = bars.length - (bars.at(-1)?.partial ? 1 : 0);
  const events: ConfirmedBreakout[] = [];
  for (let i = lookback; i < end; i++) {
    const bar = bars[i];
    const time = Date.parse(bar.date);
    const window = bars.slice(i - lookback, i);
    if (!Number.isFinite(time) || !Number.isFinite(bar.close) || bar.close <= 0 ||
      !Number.isFinite(bar.high) || !Number.isFinite(bar.low) || bar.low <= 0 || bar.low > bar.high ||
      window.some((item) => !Number.isFinite(item.high) || !Number.isFinite(item.low) || item.low <= 0 || item.low > item.high)) continue;
    const priorHigh = Math.max(...window.map((item) => item.high));
    const priorLow = Math.min(...window.map((item) => item.low));
    if (bar.close > priorHigh) events.push({ kind: "up", time: time / 1000, confirmedAt: time / 1000, price: bar.close, boundary: priorHigh });
    else if (bar.close < priorLow) events.push({ kind: "down", time: time / 1000, confirmedAt: time / 1000, price: bar.close, boundary: priorLow });
  }
  return events;
}

/** A pivot becomes visible only after `rightBars` later bars have arrived. */
export function findConfirmedPivots(
  bars: readonly PivotBar[],
  leftBars = 2,
  rightBars = 2,
): ConfirmedPivot[] {
  if (
    !Number.isInteger(leftBars) || leftBars < 1 ||
    !Number.isInteger(rightBars) || rightBars < 1
  ) return [];
  let end = bars.length;
  if (bars.at(-1)?.partial) end--;
  const events: ConfirmedPivot[] = [];
  for (let i = leftBars; i + rightBars < end; i++) {
    const pivot = bars[i];
    const stamp = Date.parse(pivot.date);
    const confirmedAt = Date.parse(bars[i + rightBars].date);
    if (!Number.isFinite(stamp) || !Number.isFinite(confirmedAt) ||
      !Number.isFinite(pivot.high) || !Number.isFinite(pivot.low) ||
      pivot.high <= 0 || pivot.low <= 0 || pivot.low > pivot.high) continue;
    const before = bars.slice(i - leftBars, i);
    const after = bars.slice(i + 1, i + rightBars + 1);
    if ([...before, ...after].some((bar) =>
      !Number.isFinite(bar.high) || !Number.isFinite(bar.low) ||
      bar.low <= 0 || bar.low > bar.high
    )) continue;
    const resistance = before.every((bar) => pivot.high > bar.high) &&
      after.every((bar) => pivot.high >= bar.high);
    const support = before.every((bar) => pivot.low < bar.low) &&
      after.every((bar) => pivot.low <= bar.low);
    if (resistance) events.push({ kind: "resistance", time: stamp / 1000, confirmedAt: confirmedAt / 1000, price: pivot.high });
    if (support) events.push({ kind: "support", time: stamp / 1000, confirmedAt: confirmedAt / 1000, price: pivot.low });
  }
  return events;
}
