import { describe, expect, it } from "vitest";
import { findConfirmedPivots, type PivotBar } from "../confirmed-pivots";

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
