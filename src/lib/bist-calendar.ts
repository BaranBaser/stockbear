// Borsa İstanbul's published 2026 Pay Piyasası holiday table, checked
// 2026-12-12. Later years require a separately verified table.
export const BIST_HOLIDAY_SOURCE = "https://www.borsaistanbul.com/resmi-tatil-gunleri";
const year = "2026";
const holidays = new Set([
  "01-01", "03-20", "03-21", "03-22", "04-23", "05-01", "05-19",
  "05-27", "05-28", "05-29", "05-30", "07-15", "08-30", "10-29",
]);
const halfDays = new Set(["03-19", "05-26", "10-28"]);
const dayClock = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit",
});

export function istanbulCalendarDay(time: number) {
  const fields = Object.fromEntries(dayClock.formatToParts(time).map(({ type, value }) => [type, value]));
  return [fields.year, fields.month, fields.day].join("-");
}

export type BistCalendarDay =
  | { kind: "unverified"; date: string }
  | { kind: "closed"; date: string; reason: "holiday" | "weekend" }
  | { kind: "half-day"; date: string; closeAt: "13:00" }
  | { kind: "trading-day"; date: string };

export function bistCalendarDay(date: string): BistCalendarDay {
  const time = Date.parse(date + "T00:00:00Z");
  if (!date.startsWith(year + "-") || !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date)
    return { kind: "unverified", date };

  const monthDay = date.slice(5);
  if (holidays.has(monthDay)) return { kind: "closed", date, reason: "holiday" };
  const weekday = new Date(time).getUTCDay();
  if (weekday === 0 || weekday === 6) return { kind: "closed", date, reason: "weekend" };
  if (halfDays.has(monthDay)) return { kind: "half-day", date, closeAt: "13:00" };
  // Calendar coverage alone does not establish intraday hours or candle finality.
  return { kind: "trading-day", date };
}
