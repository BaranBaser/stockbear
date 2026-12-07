// Same-day finalization uses explicitly checked exchange calendar dates.
// Regular historical candles outside these years are taken from the provider.
const bistHolidays = new Set([
  "01-01", "03-20", "04-23", "05-01", "05-19", "05-27", "05-28", "05-29", "07-15", "10-29",
]);
const bistHalfDays = new Set(["03-19", "05-26", "10-28"]);
const usHolidays = new Set([
  "01-01", "01-19", "02-16", "04-03", "05-25", "06-19", "07-03", "09-07", "11-26", "12-25",
]);
const usHalfDays = new Set(["11-27", "12-24"]);
const marketZones = {
  bist: "Europe/Istanbul",
  us: "America/New_York",
  crypto: "UTC",
} as const;
type Market = keyof typeof marketZones;

const clocks = Object.fromEntries(Object.entries(marketZones).map(([market, timeZone]) => [
  market,
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
])) as Record<Market, Intl.DateTimeFormat>;

function localClock(market: Market, time: number) {
  const parts = Object.fromEntries(clocks[market].formatToParts(time).map(({ type, value }) => [type, value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour) * 60 + Number(parts.minute) };
}

function equitySchedule(market: "bist" | "us", day: string) {
  const weekday = new Date(day).getUTCDay();
  if (weekday === 0 || weekday === 6) return { closed: true } as const;
  if (!day.startsWith("2026-")) return null;
  const date = day.slice(5);
  const holidays = market === "bist" ? bistHolidays : usHolidays;
  if (holidays.has(date)) return { closed: true } as const;
  const close = market === "bist"
    ? (bistHalfDays.has(date) ? 13 * 60 : 18 * 60 + 10)
    : (usHalfDays.has(date) ? 13 * 60 : 16 * 60);
  return { closed: false, close } as const;
}

const usExchanges = new Set(["NMS", "NGM", "NCM", "NAS", "NYQ", "ASE", "PCX", "BTS"]);

function marketFor(symbol: string, metadata: Record<string, unknown>): Market | null {
  if (symbol.endsWith(".IS")) return "bist";
  if (symbol === "BTC-USD") return "crypto";
  if (symbol === "^IXIC" || symbol === "^GSPC" || usExchanges.has(String(metadata.exchangeName))) return "us";
  return null;
}

const minuteMs = 60_000;
const processingDelay = 15 * minuteMs;

/** Provider timestamps are candle starts. Keep only sessions with evidence of completion. */
export function completedDailyCandles<T extends { date: string }>(
  candles: readonly T[],
  symbol: string,
  metadata: Record<string, unknown>,
  observedAt?: number,
  now = Date.now(),
): T[] {
  const market = marketFor(symbol, metadata);
  const today = market ? localClock(market, now) : null;
  const providerSeconds = typeof metadata.regularMarketTime === "number" ? metadata.regularMarketTime : NaN;
  const quoteAt = providerSeconds * 1000;
  const observation = observedAt !== undefined && observedAt <= now ? observedAt : NaN;
  const regular = (metadata.currentTradingPeriod as { regular?: { start?: unknown; end?: unknown } } | undefined)?.regular;
  const start = typeof regular?.start === "number" ? regular.start * 1000 : NaN;
  const end = typeof regular?.end === "number" ? regular.end * 1000 : NaN;

  return candles.filter((candle, index) => {
    const time = Date.parse(candle.date);
    if (!Number.isFinite(time) || time > now) return false;
    if (!market || !today) {
      const next = Date.parse(candles[index + 1]?.date ?? "");
      // Overnight futures and FX have provider-specific rollover. A later daily
      // row is evidence of rollover, even if the current row is still open.
      if (next > time && next <= now) return true;
      return time >= start && time < end && end - start <= 26 * 60 * minuteMs &&
        observation >= end + processingDelay && quoteAt >= end - 5 * minuteMs && quoteAt <= observation;
    }
    const local = localClock(market, time);
    if (market === "crypto") {
      return local.day < today.day &&
        (observedAt === undefined || (Number.isFinite(observation) && localClock(market, observation).day > local.day));
    }
    const schedule = equitySchedule(market, local.day);
    if (schedule?.closed) return false;
    if (observedAt === undefined) return local.day < today.day;
    if (!Number.isFinite(observation)) return false;
    const seen = localClock(market, observation);
    if (local.day < seen.day) return true;
    if (local.day !== seen.day || !schedule ||
        !Number.isFinite(quoteAt) || quoteAt > observation) return false;
    const quote = localClock(market, quoteAt);
    return seen.day === local.day && seen.minute >= schedule.close + processingDelay / minuteMs &&
      quote.day === local.day && quote.minute >= schedule.close - 5;
  });
}
