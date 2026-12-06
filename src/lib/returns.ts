export function sessionReturn(
  history: readonly { close: number }[],
  sessions: number,
): number | null {
  if (!Number.isInteger(sessions) || sessions < 1 || history.length <= sessions)
    return null;
  const end = history.at(-1)!.close;
  const start = history[history.length - 1 - sessions].close;
  return Number.isFinite(end) && Number.isFinite(start) && start > 0 && end > 0
    ? (end / start - 1) * 100
    : null;
}

export function normalizeCommonCloses(
  series: readonly { id: string; points: readonly { date: string; close: number }[] }[],
) {
  if (series.length < 2) return [];
  const byDate = series.map(({ points }) => new Map(points
    .filter(({ close }) => Number.isFinite(close) && close > 0)
    .map(({ date, close }) => [date.slice(0, 10), close])));
  const dates = [...byDate[0].keys()].filter((day) => byDate.every((map) => map.has(day))).sort();
  if (dates.length < 2) return [];
  return dates.map((date) => ({
    date,
    values: Object.fromEntries(series.map(({ id }, i) => [id, 100 * byDate[i].get(date)! / byDate[i].get(dates[0])!])),
  }));
}
