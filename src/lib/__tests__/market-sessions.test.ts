import { expect, it } from "vitest";
import { completedDailyCandles } from "../market-sessions";

function completed(symbol: string, dates: string[], now: string, quote: string, meta = {}, observed = now) {
  return completedDailyCandles(dates.map((date) => ({ date })), symbol,
    { regularMarketTime: Date.parse(quote) / 1000, ...meta }, Date.parse(observed), Date.parse(now))
    .map(({ date }) => date);
}

it("uses Istanbul dates at UTC midnight and skips the unfinished next local day", () => {
  const dates = ["2026-12-07T07:00:00Z", "2026-12-08T07:00:00Z"];
  expect(completed("THYAO.IS", dates, "2026-12-07T22:00:00Z", "2026-12-07T15:10:00Z")).toEqual(dates.slice(0, 1));
});

it("honors BIST holiday and half-day dates", () => {
  const dates = ["2026-10-28T07:00:00Z", "2026-10-29T07:00:00Z"];
  expect(completed("THYAO.IS", dates, "2026-10-28T10:30:00Z", "2026-10-28T09:40:00Z")).toEqual([]);
  expect(completed("THYAO.IS", dates, "2026-10-28T10:30:00Z", "2026-10-28T10:00:00Z")).toEqual(dates.slice(0, 1));
  expect(completed("THYAO.IS", dates, "2026-10-29T22:00:00Z", "2026-10-28T10:00:00Z")).toEqual(dates.slice(0, 1));
});

it.each([
  ["2026-07-06T13:30:00Z", "2026-07-06T20:00:00Z", "2026-07-06T20:15:00Z"],
  ["2026-12-07T14:30:00Z", "2026-12-07T21:00:00Z", "2026-12-07T21:15:00Z"],
  ["2026-11-27T14:30:00Z", "2026-11-27T18:00:00Z", "2026-11-27T18:15:00Z"],
])("uses New York DST and the shorter post-Thanksgiving session for %s", (bar, close, observed) => {
  expect(completed("AAPL", [bar], close, close, { exchangeName: "NMS" })).toEqual([]);
  expect(completed("AAPL", [bar], observed, close, { exchangeName: "NMS" })).toEqual([bar]);
});

it("does not finalize a stale intraday payload or assume a missing calendar year", () => {
  const date = "2026-12-07T14:30:00Z";
  expect(completed("^IXIC", [date], "2026-12-07T22:00:00Z", "2026-12-07T21:00:00Z", {}, "2026-12-07T21:05:00Z")).toEqual([]);
  expect(completed("^IXIC", ["2028-12-07T14:30:00Z"], "2028-12-07T22:00:00Z", "2028-12-07T21:00:00Z")).toEqual([]);
});

it("uses UTC rollover for the round-the-clock BTC series", () => {
  const dates = ["2026-12-06T00:00:00Z", "2026-12-07T00:00:00Z"];
  expect(completed("BTC-USD", dates, "2026-12-07T00:01:00Z", "2026-12-07T00:00:00Z")).toEqual(dates.slice(0, 1));
  expect(completed("BTC-USD", dates, "2026-12-07T00:01:00Z", "2026-12-06T23:59:00Z", {}, "2026-12-06T23:59:01Z")).toEqual([]);
});

it("treats an overnight contract's newest row as uncertain without rollover or a closing signal", () => {
  const dates = ["2026-12-06T23:00:00Z", "2026-12-07T23:00:00Z"];
  expect(completed("GC=F", dates, "2026-12-08T00:10:00Z", "2026-12-07T23:59:00Z")).toEqual(dates.slice(0, 1));
});
