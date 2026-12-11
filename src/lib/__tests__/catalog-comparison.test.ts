import { expect, it } from "vitest";
import { normalizeCommonCloses } from "../returns";

it("rebases local-currency closes to 100 on common dates, ignoring nonmatching sessions", () => {
  const result = normalizeCommonCloses([
    { id: "AAPL", points: [{ date: "2026-12-02T14:30:00Z", close: 200 }, { date: "2026-12-03", close: 220 }] },
    { id: "THYAO", points: [{ date: "2026-12-01", close: 149 }, { date: "2026-12-02T07:00:00Z", close: 300 }, { date: "2026-12-03", close: 285 }] },
  ]);
  expect(result).toEqual([
    { date: "2026-12-02", values: { AAPL: 100, THYAO: 100 } },
    { date: "2026-12-03", values: { AAPL: 110, THYAO: 95 } },
  ]);
});

it("does not calculate a return when two valid shared closes are not available", () => {
  expect(normalizeCommonCloses([
    { id: "A", points: [{ date: "2026-12-01", close: 0 }, { date: "2026-12-02", close: 20 }] },
    { id: "B", points: [{ date: "2026-12-01", close: 10 }, { date: "2026-12-02", close: 20 }] },
  ])).toEqual([]);
});
