import { describe, expect, it } from "vitest";
import { bistCalendarDay, istanbulCalendarDay } from "../bist-calendar";

describe("verified BIST 2026 holiday coverage", () => {
  it("distinguishes October holiday, preceding half day and regular trading day", () => {
    expect(bistCalendarDay("2026-10-29")).toMatchObject({ kind: "closed", reason: "holiday" });
    expect(bistCalendarDay("2026-10-28")).toMatchObject({ kind: "half-day", closeAt: "13:00" });
    expect(bistCalendarDay("2026-12-07")).toMatchObject({ kind: "trading-day" });
  });

  it("keeps unavailable years unverified even for weekends and rejects nonexistent dates", () => {
    expect(bistCalendarDay("2027-01-04").kind).toBe("unverified");
    expect(bistCalendarDay("2027-01-02").kind).toBe("unverified");
    expect(bistCalendarDay("2026-02-29").kind).toBe("unverified");
    expect(bistCalendarDay("2026-10-31")).toMatchObject({ kind: "closed", reason: "weekend" });
  });

  it("evaluates the exchange date at the Istanbul midnight boundary", () => {
    const before = istanbulCalendarDay(Date.parse("2026-10-28T20:59:59Z"));
    const after = istanbulCalendarDay(Date.parse("2026-10-28T21:00:00Z"));
    expect(bistCalendarDay(before).kind).toBe("half-day");
    expect(bistCalendarDay(after).kind).toBe("closed");
  });
});
