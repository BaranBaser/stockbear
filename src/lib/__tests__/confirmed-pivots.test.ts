import { describe, expect, it } from "vitest";
import { findConfirmedBreakouts, findConfirmedEngulfingPatterns, findConfirmedPivots, type BreakoutBar, type PatternBar, type PivotBar } from "../confirmed-pivots";

const bars: PivotBar[] = [
  [10, 8], [11, 9], [14, 10], [12, 9], [11, 7], [10, 8], [9, 8],
].map(([high, low], i) => ({
  date: new Date(Date.UTC(2026, 0, i + 1)).toISOString(), high, low,
}));

describe("confirmed chart pivots", () => {
  it("publishes swing levels at their confirmation bar, never at the unconfirmed tail", () => {
    const pivots = findConfirmedPivots(bars);
    expect(pivots).toEqual([
      {
        kind: "resistance",
        time: Date.parse(bars[2].date) / 1000,
        confirmedAt: Date.parse(bars[4].date) / 1000,
        price: 14,
      },
      {
        kind: "support",
        time: Date.parse(bars[4].date) / 1000,
        confirmedAt: Date.parse(bars[6].date) / 1000,
        price: 7,
      },
    ]);
  });

  it("is prefix invariant for confirmed events and ignores a partial confirmation bar", () => {
    const full = findConfirmedPivots(bars);
    for (let length = 1; length <= bars.length; length++) {
      const prefix = findConfirmedPivots(bars.slice(0, length));
      expect(prefix).toEqual(full.filter((event) =>
        event.confirmedAt <= Date.parse(bars[length - 1].date) / 1000,
      ));
    }
    const withPartialTail = [...bars, {
      date: new Date(Date.UTC(2026, 0, 8)).toISOString(), high: 12, low: 7,
      partial: true,
    }];
    expect(findConfirmedPivots(withPartialTail)).toEqual(full);
  });
});

describe("confirmed close breakouts", () => {
  const bars: BreakoutBar[] = Array.from({ length: 24 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
    low: 99,
    high: 101,
    close: 100,
  }));

  it("marks an up or down range breakout only at that completed close", () => {
    bars[20] = { ...bars[20], high: 103, close: 102 };
    bars[22] = { ...bars[22], low: 97, close: 98 };
    expect(findConfirmedBreakouts(bars)).toEqual([
      { kind: "up", time: Date.parse(bars[20].date) / 1000, confirmedAt: Date.parse(bars[20].date) / 1000, price: 102, boundary: 101 },
      { kind: "down", time: Date.parse(bars[22].date) / 1000, confirmedAt: Date.parse(bars[22].date) / 1000, price: 98, boundary: 99 },
    ]);
  });

  it("is prefix invariant and omits an available partial tail", () => {
    const full = findConfirmedBreakouts(bars);
    for (let length = 1; length <= bars.length; length++) {
      expect(findConfirmedBreakouts(bars.slice(0, length))).toEqual(full.filter((event) =>
        event.confirmedAt <= Date.parse(bars[length - 1].date) / 1000,
      ));
    }
    expect(findConfirmedBreakouts([...bars, { ...bars.at(-1)!, partial: true }])).toEqual(full);
  });
});

describe("confirmed engulfing patterns", () => {
  const bars: PatternBar[] = [
    { date: "2026-04-01T12:00:00Z", open: 100, close: 95, high: 101, low: 94 },
    { date: "2026-04-02T12:00:00Z", open: 94, close: 102, high: 103, low: 93 },
    { date: "2026-04-03T12:00:00Z", open: 103, close: 93, high: 104, low: 92 },
    { date: "2026-04-04T12:00:00Z", open: 92, close: 106, high: 107, low: 91 },
  ];

  it("confirms bullish and bearish engulfing markers on the second closed bar", () => {
    expect(findConfirmedEngulfingPatterns(bars)).toEqual([
      { kind: "bullish-engulfing", time: Date.parse(bars[1].date) / 1000, confirmedAt: Date.parse(bars[1].date) / 1000, price: 102 },
      { kind: "bearish-engulfing", time: Date.parse(bars[2].date) / 1000, confirmedAt: Date.parse(bars[2].date) / 1000, price: 93 },
      { kind: "bullish-engulfing", time: Date.parse(bars[3].date) / 1000, confirmedAt: Date.parse(bars[3].date) / 1000, price: 106 },
    ]);
  });

  it("does not publish an available partial tail or repaint prior patterns", () => {
    const full = findConfirmedEngulfingPatterns(bars);
    for (let length = 1; length <= bars.length; length++) {
      expect(findConfirmedEngulfingPatterns(bars.slice(0, length))).toEqual(full.filter((event) =>
        event.confirmedAt <= Date.parse(bars[length - 1].date) / 1000,
      ));
    }
    expect(findConfirmedEngulfingPatterns([...bars, { ...bars.at(-1)!, partial: true }])).toEqual(full);
  });
});
