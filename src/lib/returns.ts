import { percentChange } from "./decimal";

export function sessionReturn(
  history: readonly { close: number }[],
  sessions: number,
): number | null {
  if (!Number.isInteger(sessions) || sessions < 1 || history.length <= sessions)
    return null;
  const end = history.at(-1)!.close;
  const start = history[history.length - 1 - sessions].close;
  return Number.isFinite(end) && Number.isFinite(start) && start > 0 && end > 0
    ? percentChange(start, end)
    : null;
}
