import { expect, it } from "vitest";
import { reportPageSlices } from "../report-pages";

it("fits a short report on one page", () => {
  expect(reportPageSlices(500, 700, [150, 300, 500])).toEqual([{ top: 0, rows: 500 }]);
});

it("uses the last fitting section break and preserves all rows", () => {
  expect(reportPageSlices(1500, 650, [200, 550, 900, 1300, 1500])).toEqual([
    { top: 0, rows: 550 }, { top: 550, rows: 350 }, { top: 900, rows: 600 },
  ]);
});

it("slices an oversized section without omitting its remaining rows", () => {
  expect(reportPageSlices(1700, 650, [1200, 1700])).toEqual([
    { top: 0, rows: 650 }, { top: 650, rows: 550 }, { top: 1200, rows: 500 },
  ]);
});
