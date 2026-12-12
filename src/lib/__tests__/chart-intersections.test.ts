import { describe, expect, it } from "vitest";
import { findDrawingIntersections } from "../chart-intersections";
import type { ChartDrawing } from "../chart-pings";

const iso = (value: number) => new Date(value * 1000).toISOString();
const resolve = (date: string) => Date.parse(date) / 1000;
const shape = (name: string, tool: ChartDrawing["tool"], anchors: [number, number][]): ChartDrawing =>
  ({ id: name, symbol: "THYAO", tool, name, color: "#123456",
    anchors: anchors.map(([time, price]) => ({ time: iso(time), price })) });

describe("price pane drawing intersections", () => {
  it("finds a crossing on the shared price scale and refuses a missing bar gap", () => {
    const trend = shape("trend", "trend", [[60, 100], [240, 130]]);
    const horizontal = shape("line", "horizontal", [[60, 115]]);
    expect(findDrawingIntersections([trend, horizontal], [60, 120, 180, 240], resolve, 60))
      .toEqual([{ x: 1.5, time: 150, price: 115, first: "trend", second: "line", kind: "cross" }]);
    expect(findDrawingIntersections([trend, horizontal], [60, 120, 210, 240], resolve, 60)).toEqual([]);
    expect(findDrawingIntersections([trend, { ...horizontal, symbol: "MGROS" }], [60, 120, 180, 240], resolve, 60)).toEqual([]);
  });

  it("classifies an endpoint as touching and rejects a collinear overlap", () => {
    const trend = shape("trend", "trend", [[60, 100], [180, 120]]);
    const contact = shape("contact", "trend", [[180, 120], [240, 110]]);
    expect(findDrawingIntersections([trend, contact], [60, 120, 180, 240], resolve, 60))
      .toMatchObject([{ time: 180, price: 120, kind: "touch" }]);
    const overlap = shape("overlap", "trend", [[120, 110], [240, 130]]);
    expect(findDrawingIntersections([trend, overlap], [60, 120, 180, 240], resolve, 60)).toEqual([]);
  });

  it("deduplicates a rectangle corner, and recomputes when a drawing moves", () => {
    const rectangle = shape("rectangle", "rectangle", [[60, 100], [180, 120]]);
    const trend = shape("trend", "trend", [[60, 120], [180, 140]]);
    expect(findDrawingIntersections([rectangle, trend], [60, 120, 180], resolve, 60))
      .toMatchObject([{ time: 60, price: 120, kind: "touch" }]);
    const moved = shape("trend", "trend", [[60, 121], [180, 141]]);
    expect(findDrawingIntersections([rectangle, moved], [60, 120, 180], resolve, 60)).toEqual([]);
  });
});
