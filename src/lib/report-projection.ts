import { percentChange } from "./decimal";
import type { EngineResult } from "./ml.engine";

export function reportProjection(analysis: Pick<EngineResult, "currentPrice" | "asOf" | "predictions">, horizon: number) {
  const target = analysis.predictions.find(({ horizonDays }) => horizonDays === horizon)?.expectedPrice;
  if (target === undefined || !Number.isFinite(target) || target <= 0 ||
    !Number.isFinite(analysis.currentPrice) || analysis.currentPrice <= 0) return null;
  return {
    target,
    basePrice: analysis.currentPrice,
    baseAsOf: analysis.asOf,
    returnPercent: percentChange(analysis.currentPrice, target)!,
  };
}

export function reportIndicatorDirection(value: number, reference: number) {
  if (!Number.isFinite(value) || !Number.isFinite(reference) || value === reference) return "neutral";
  return value > reference ? "above" : "below";
}

export function reportPageSlices(width: number, height: number, pageWidth: number, pageHeight: number) {
  if (![width, height, pageWidth, pageHeight].every((value) => Number.isFinite(value) && value > 0) ||
    !Number.isInteger(width) || !Number.isInteger(height)) throw new Error("Rapor boyutu geçersiz.");
  const pagePixels = Math.floor(width * pageHeight / pageWidth);
  if (pagePixels < 1) throw new Error("Rapor sayfası çok kısa.");
  return Array.from({ length: Math.ceil(height / pagePixels) }, (_, index) => {
    const top = index * pagePixels;
    return { top, height: Math.min(pagePixels, height - top) };
  });
}
