import { describe, expect, it } from "vitest";
import { moveChartSelection } from "../chart-keyboard";

const times = [10, 20, 30];

describe("accessible chart keyboard navigation", () => {
  it("moves one candle left and right", () => {
    expect(moveChartSelection(times, 20, "ArrowLeft")).toBe(10);
    expect(moveChartSelection(times, 20, "ArrowRight")).toBe(30);
  });

  it("jumps to the first and last candle", () => {
    expect(moveChartSelection(times, 20, "Home")).toBe(10);
    expect(moveChartSelection(times, 20, "End")).toBe(30);
  });

  it("does not wrap at either boundary or consume unrelated keys", () => {
    expect(moveChartSelection(times, 10, "ArrowLeft")).toBeUndefined();
    expect(moveChartSelection(times, 30, "ArrowRight")).toBeUndefined();
    expect(moveChartSelection(times, 20, "Enter")).toBeUndefined();
    expect(moveChartSelection([], undefined, "Home")).toBeUndefined();
  });

  it("starts from the latest candle when no crosshair selection exists", () => {
    expect(moveChartSelection(times, undefined, "ArrowLeft")).toBe(20);
  });
});
