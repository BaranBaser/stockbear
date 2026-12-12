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
