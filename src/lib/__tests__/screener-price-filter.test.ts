import { expect, it } from "vitest";
import { matchesScreenerPrice, screenerPriceIssue } from "../screener-price-filter";

it("leaves blank bounds open, including prices above the former default cap", () => {
  expect(matchesScreenerPrice(4500, "", "")).toBe(true);
  expect(matchesScreenerPrice(4500, "2000", "")).toBe(true);
  expect(matchesScreenerPrice(4500, "", "1000")).toBe(false);
  expect(matchesScreenerPrice(1, "", "0")).toBe(false);
  expect(matchesScreenerPrice(1000, "1000", "1000")).toBe(true);
});

it("explains inverted and invalid bounds", () => {
  expect(screenerPriceIssue("20", "10")).toMatch(/büyük/);
  expect(screenerPriceIssue("", "-1")).toMatch(/pozitif/);
  expect(screenerPriceIssue("Infinity", "")).toMatch(/pozitif/);
  expect(screenerPriceIssue("", "50")).toBeNull();
});
