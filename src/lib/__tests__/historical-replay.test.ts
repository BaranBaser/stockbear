import { describe, expect, it, vi } from "vitest";
import { bistCalendarDay } from "../bist-calendar";
import * as engine from "../ml.engine";
import { replayVerifiedBistSessions, verifiedBistSignalForSession, type ReplayCandle } from "../historical-replay";

function verifiedHistory(end = "2026-06-30") {
  const candles: ReplayCandle[] = [];
  const last = Date.parse(`${end}T00:00:00Z`);
  for (let time = Date.parse("2026-01-01T00:00:00Z"); time <= last; time += 86_400_000) {
    const date = new Date(time).toISOString().slice(0, 10);
    const calendar = bistCalendarDay(date);
    if (calendar.kind !== "trading-day" && calendar.kind !== "half-day") continue;
    const close = 100 + candles.length * 0.1;
    candles.push({ date: `${date}T15:00:00.000Z`, open: close, high: close + 1, low: close - 1, close, volume: 1000 });
  }
  return candles;
}

describe("verified BIST historical session replay", () => {
  it("emits one-session signals from prefix-only history and names source/target sessions", () => {
    const history = verifiedHistory();
    const replay = replayVerifiedBistSessions(history, "thyao");
    expect(replay.length).toBe(history.length - 50);
    expect(replay[0]).toMatchObject({
      symbol: "THYAO",
      sessionDate: "2026-03-12",
      targetSessionDate: "2026-03-13",
      sourceTimestamp: history[49].date,
      ruleVersion: "baseline-v1",
      calendarVersion: "BIST-2026-verified",
    });
    expect(replay[0].explanation.join(" ")).toMatch(/Puan eşiği/);
    expect([-1, 0, 1]).toContain(replay[0].outcome);
  });

  it("returns only the selected source session without including later candles in its rule prefix", () => {
    const history = verifiedHistory();
    const all = replayVerifiedBistSessions(history, "THYAO");
    const evaluate = vi.spyOn(engine, "runSimpleTechnicalEngine");
    try {
      expect(verifiedBistSignalForSession(history, "THYAO", all[0].sessionDate)).toEqual(all[0]);
      expect(verifiedBistSignalForSession(history, "THYAO", "2026-07-01")).toBeNull();
      expect(verifiedBistSignalForSession(history, "THYAO", history.at(-1)!.date.slice(0, 10))).toBeNull();
      expect(evaluate).toHaveBeenCalledExactlyOnceWith(history.slice(0, 50), "THYAO");
      const gap = history.filter((_, index) => index !== 70);
      expect(() => verifiedBistSignalForSession(gap, "THYAO", all[0].sessionDate)).toThrow("günlük mum eksik");
      expect(evaluate).toHaveBeenCalledTimes(1);
    } finally {
      evaluate.mockRestore();
    }
  });

  it("blocks missing verified sessions, closed-day bars and unsupported calendar years", () => {
    const history = verifiedHistory();
    history.splice(70, 1);
    expect(() => replayVerifiedBistSessions(history, "THYAO")).toThrow("günlük mum eksik");
    const unknown = [...verifiedHistory(), {
      date: "2027-01-04T15:00:00.000Z", open: 200, high: 201, low: 199, close: 200, volume: 1000,
    }];
    expect(() => replayVerifiedBistSessions(unknown, "THYAO")).toThrow("Takvim kapsamı doğrulanmadı");
  });

  it("rejects partial candles instead of treating them as confirmed sessions", () => {
    const history = verifiedHistory();
    history[50].partial = true;
    expect(() => replayVerifiedBistSessions(history, "THYAO")).toThrow("tamamlanmış");
  });
});
