import { bistCalendarDay, istanbulCalendarDay } from "./bist-calendar";
import { runSimpleTechnicalEngine, validateAnalysisCandles, type AnalysisCandle } from "./ml.engine";
import { compareDecimal } from "./decimal";

export type ReplayCandle = AnalysisCandle & { date: string; open: number; partial?: boolean };

export function verifiedBistSignalForSession(history: ReplayCandle[], symbol: string, sessionDate: string) {
  const row = replayVerifiedBistSessions(history, symbol).find((item) => item.sessionDate === sessionDate);
  return row ?? null;
}

export function replayVerifiedBistSessions(history: ReplayCandle[], symbol: string) {
  if (history.length < 51) throw new Error("Tek seans replay için en az 51 günlük mum gerekir.");
  const sessionByDate = new Map<string, ReplayCandle>();
  for (const candle of history) {
    const time = Date.parse(candle.date);
    if (!Number.isFinite(time)) {
      throw new Error("Replay yalnızca sıralı, tamamlanmış ve geçerli günlük OHLCV mumları kabul eder.");
    }
    const day = istanbulCalendarDay(time);
    const calendar = bistCalendarDay(day);
    if (calendar.kind === "unverified") throw new Error(`Takvim kapsamı doğrulanmadı: ${day}. Replay engellendi.`);
    if (calendar.kind === "closed") throw new Error(`Kapalı seans için mum bulundu: ${day}. Replay engellendi.`);
    if (time > Date.now() || !Number.isFinite(candle.open) || candle.open <= 0 || candle.open < candle.low || candle.open > candle.high || candle.partial) {
      throw new Error("Replay yalnızca sıralı, tamamlanmış ve geçerli günlük OHLCV mumları kabul eder.");
    }
    if (sessionByDate.has(day)) throw new Error(`Replay günlük mum gerektirir; aynı seansta birden çok kayıt var: ${day}.`);
    sessionByDate.set(day, candle);
  }

  const firstDay = [...sessionByDate.keys()][0];
  const lastDay = [...sessionByDate.keys()].at(-1)!;
  for (let cursor = Date.parse(`${firstDay}T00:00:00Z`); cursor <= Date.parse(`${lastDay}T00:00:00Z`); cursor += 86_400_000) {
    const day = new Date(cursor).toISOString().slice(0, 10);
    const calendar = bistCalendarDay(day);
    if (calendar.kind === "unverified") throw new Error(`Takvim kapsamı doğrulanmadı: ${day}. Replay engellendi.`);
    if ((calendar.kind === "trading-day" || calendar.kind === "half-day") && !sessionByDate.has(day)) {
      throw new Error(`Doğrulanmış seansta günlük mum eksik: ${day}. Replay engellendi.`);
    }
  }

  const ordered = [...sessionByDate.values()];
  validateAnalysisCandles(ordered);
  return ordered.slice(49, -1).map((candle, offset) => {
    const index = offset + 49;
    const analysis = runSimpleTechnicalEngine(ordered.slice(0, index + 1), symbol);
    return {
      symbol: symbol.trim().toUpperCase(),
      sessionDate: istanbulCalendarDay(Date.parse(candle.date)),
      targetSessionDate: istanbulCalendarDay(Date.parse(ordered[index + 1].date)),
      sourceTimestamp: candle.date,
      originCloseText: candle.decimalText?.close ?? String(candle.close),
      targetCloseText: ordered[index + 1].decimalText?.close ?? String(ordered[index + 1].close),
      outcome: compareDecimal(ordered[index + 1].decimalText?.close ?? String(ordered[index + 1].close), candle.decimalText?.close ?? String(candle.close)),
      decision: analysis.decision,
      score: analysis.rawScore,
      explanation: analysis.explanation,
      ruleVersion: "baseline-v1",
      calendarVersion: "BIST-2026-verified",
    };
  });
}
