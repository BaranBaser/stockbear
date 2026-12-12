export function moveChartSelection(times: readonly number[], selectedTime: number | undefined, key: string) {
  if (!times.length) return undefined;
  const current = times.indexOf(selectedTime ?? NaN);
  const index = current < 0 ? times.length - 1 : current;
  const next = key === "ArrowLeft" ? index - 1
    : key === "ArrowRight" ? index + 1
      : key === "Home" ? 0
        : key === "End" ? times.length - 1 : -1;
  return next < 0 || next >= times.length ? undefined : times[next];
}
