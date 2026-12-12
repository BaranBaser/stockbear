import { compareDecimal } from "./decimal";
import type { Alarm } from "./local-data";
import type { MarketQuote } from "./market-feed";
export const ALARM_MAX_AGE_MS = 36 * 60 * 60 * 1000;
export function alarmQuoteIssue(
  quote: MarketQuote | undefined,
  now = Date.now(),
) {
  if (!quote) return "Fiyat alınamadı.";
  if (quote.currency !== "TRY")
    return `Para birimi ${quote.currency}; TL alarmı kontrol edilmedi.`;
  const age = now - Date.parse(quote.asOf);
  if (!Number.isFinite(age) || age < -60_000 || age > ALARM_MAX_AGE_MS)
    return "Fiyat 36 saatten eski veya zamanı geçersiz; alarm kontrol edilmedi.";
  return null;
}
export function alarmEvent(
  alarm: Alarm,
  quote: MarketQuote | undefined,
  now = Date.now(),
) {
  if (!alarm.active || alarmQuoteIssue(quote, now) || !quote) return null;
  const createdAt = Date.parse(alarm.createdAt);
  if (!Number.isFinite(createdAt) || Date.parse(quote.asOf) < createdAt) return null;
  const targetPriceText = alarm.targetPriceText ?? String(alarm.targetPrice);
  const triggeredPriceText = quote.decimalText?.regularMarketPrice ?? String(quote.price);
  const comparison = compareDecimal(triggeredPriceText, targetPriceText);
  if (alarm.type === "above" ? comparison < 0 : comparison > 0) return null;
  return {
    alarmId: alarm.id,
    symbol: alarm.symbol,
    type: alarm.type,
    targetPrice: alarm.targetPrice,
    targetPriceText,
    triggeredPrice: quote.price,
    triggeredPriceText,
    quoteAsOf: quote.asOf,
    triggeredAt: new Date(now).toISOString(),
  };
}
