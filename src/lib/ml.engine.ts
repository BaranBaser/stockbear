// ml.engine.ts
// Kapsamlı Algoritmik ve Matematiksel Karar Motoru (LLM veya dış API kullanılmaz)

export type AnalysisCandle = { close: number; high: number; low: number; volume: number; date?: string; decimalText?: { close?: string } };
export const SIGNAL_RULE_VERSION = "baseline-v1";
export function validateAnalysisCandles(history: AnalysisCandle[]) {
  if (history.length < 50) throw new Error("Analiz için en az 50 geçerli günlük mum gerekir.");
  if (history.some(c => ![c.close, c.high, c.low, c.volume].every(Number.isFinite) || c.close <= 0 || c.low <= 0 || c.low > c.close || c.high < c.close || c.volume < 0)) throw new Error("Geçersiz OHLCV verisi.");
  if (
    history.some(
      (c, i) =>
        c.date !== undefined &&
        (!Number.isFinite(Date.parse(c.date)) ||
          Date.parse(c.date) > Date.now() ||
          (i > 0 &&
            history[i - 1].date !== undefined &&
            Date.parse(c.date) <= Date.parse(history[i - 1].date!))),
    )
  ) {
    throw new Error("Analiz mumları için geçmişe ait, geçerli ve kronolojik zaman damgaları gerekir.");
  }
}

// ─── Types ────────────────────────────────────────────────────────────────────

export type MLModelName = "RidgeRegression" | "MomentumExtrapolation" | "MeanReversion" | "EMA_Projection";

export interface ModelPrediction {
  model: MLModelName;
  prediction: number;
  weight: number;
  mape: number | null;
}

export interface HorizonPrediction {
  horizonDays: number;
  expectedPrice: number;
  lowerBand: number;
  upperBand: number;
  expectedReturnPercent: number;
  evaluationScore: number | null;
  mape: number | null;
  models: ModelPrediction[];
  evaluationSamples?: number;
}

export interface KronosPrediction {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface EngineResult {
  asOf?: string;
  ruleVersion: string;
  decisionReason: "SCORE_THRESHOLD" | "HIGH_VOLATILITY_GATE";
  currency: string;
  decision: "AL" | "SAT" | "BEKLE";
  signalScore: number;
  rawScore: number;
  currentPrice: number;
  currentPriceText?: string;
  volatility: number;
  trend: "YÜKSELEN" | "DÜŞEN" | "YATAY";
  predictions: HorizonPrediction[];
  indicators: {
    rsi: number;
    macd: number;
    macdSignal: number;
    sma20: number;
    sma50: number;
    stochastic: { k: number | null; d: number | null };
    adx: number;
    cci: number;
    obv: number;
    vwap: number;
    atr: number;
    mfi: number | null;
    rvol: number | null;
    supertrend: { value: number; direction: "UP" | "DOWN" } | null;
    ichimoku: { tenkan: number; kijun: number; spanA: number; spanB: number } | null;
  };
  regime: "TRENDING_UP" | "TRENDING_DOWN" | "RANGING" | "HIGH_VOLATILITY";
  riskManagement: {
    suggestedStopLoss: number;
    suggestedTakeProfit: number;
    suggestedPositionSize: number | null;
    riskRewardRatio: number;
  };
  supportLevels: number[];
  resistanceLevels: number[];
  observedSupportLevels: number[];
  observedResistanceLevels: number[];
  projectedSupportLevels: number[];
  projectedResistanceLevels: number[];
  interpolatedPredictions?: HorizonPrediction[];
  basePredictions?: HorizonPrediction[];
  kronosPredictions?: KronosPrediction[];
}

export interface SimpleTechnicalResult {
  decision: "AL" | "SAT" | "BEKLE";
  rawScore: number;
  currentPrice: number;
  explanation: string[];
}

// ─── Volatility (canonical) ──────────────────────────────────────────────────

/** Compute annualized volatility from daily closes (%). */
export function calcVolatility(closes: number[]): number {
  if (closes.some(price => !Number.isFinite(price) || price <= 0)) throw new Error("Volatilite için geçerli fiyatlar gereklidir.");
  const prices = closes.slice(-61);
  if (prices.length < 3) return 0;
  const returns = prices.slice(1).map((price, i) => Math.log(price / prices[i]));
  const mean = returns.reduce((sum, r) => sum + r, 0) / returns.length;
  const variance = returns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / (returns.length - 1);
  return Math.sqrt(variance * 252) * 100;
}

// ─── Core Indicators ─────────────────────────────────────────────────────────

/** Simple Moving Average */
export function calcSMA(closes: number[], period: number): number {
  if (closes.length < period) return closes[closes.length - 1] || 0;
  return closes.slice(-period).reduce((a, b) => a + b, 0) / period;
}

/** Exponential Moving Average */
export function calcEMA(closes: number[], period: number): number {
  if (closes.length < period) return closes[closes.length - 1] || 0;
  const k = 2 / (period + 1);
  let ema = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < closes.length; i++) {
    ema = closes[i] * k + ema * (1 - k);
  }
  return ema;
}

/** RSI using Wilder's exponential smoothing */
export function calcRSI(closes: number[], period = 14): number {
  if (closes.length < period + 1) return 50;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) avgGain += diff; else avgLoss -= diff;
  }
  avgGain /= period;
  avgLoss /= period;
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }
  if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
  const rs = avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
}

/** Bollinger Bands */
export function calcBollinger(closes: number[], period = 20): { upper: number; middle: number; lower: number } {
  const middle = calcSMA(closes, period);
  if (closes.length < period) return { upper: middle * 1.02, middle, lower: middle * 0.98 };
  const slice = closes.slice(-period);
  const variance = slice.reduce((acc, val) => acc + Math.pow(val - middle, 2), 0) / period;
  const std = Math.sqrt(variance);
  return { upper: middle + 2 * std, middle, lower: middle - 2 * std };
}

/** MACD (signal = EMA9 of MACD line, not of raw prices) */
export function calcMACD(closes: number[]): { macd: number; signal: number; hist: number } {
  const macdSeries: number[] = [];
  const k12 = 2 / 13;
  const k26 = 2 / 27;
  let ema12 = closes.slice(0, 12).reduce((a, b) => a + b, 0) / 12;
  let ema26 = closes.slice(0, 26).reduce((a, b) => a + b, 0) / 26;

  for (let i = 0; i < closes.length; i++) {
    if (i >= 12) ema12 = closes[i] * k12 + ema12 * (1 - k12);
    if (i >= 26) ema26 = closes[i] * k26 + ema26 * (1 - k26);
    if (i >= 25) macdSeries.push(ema12 - ema26);
  }

  // Signal line = EMA9 of MACD series
  const signalK = 2 / 10;
  const initialSignal = macdSeries.slice(0, 9);
  let signal = initialSignal.length
    ? initialSignal.reduce((a, b) => a + b, 0) / initialSignal.length
    : 0;
  for (let i = 9; i < macdSeries.length; i++) {
    signal = macdSeries[i] * signalK + signal * (1 - signalK);
  }

  const macd = macdSeries[macdSeries.length - 1] || 0;
  return { macd, signal, hist: macd - signal };
}

/** Stochastic Oscillator: %K = (Close-LowN)/(HighN-LowN)*100, %D = SMA3(%K) */
export function calcStochastic(
  closes: number[],
  highs: number[],
  lows: number[],
  kPeriod = 14,
  dPeriod = 3,
): { k: number | null; d: number | null } {
  if (
    closes.length < kPeriod ||
    highs.length !== closes.length ||
    lows.length !== closes.length
  ) {
    return { k: null, d: null };
  }
  const kValues: (number | null)[] = [];
  for (let i = kPeriod - 1; i < closes.length; i++) {
    let highMax = -Infinity;
    let lowMin = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j++) {
      if (highs[j] > highMax) highMax = highs[j];
      if (lows[j] < lowMin) lowMin = lows[j];
    }
    const range = highMax - lowMin;
    kValues.push(
      range > 0 && Number.isFinite(range)
        ? ((closes[i] - lowMin) / range) * 100
        : null,
    );
  }
  const k = kValues.at(-1) ?? null;
  const recentValues = kValues.slice(-dPeriod);
  const d =
    recentValues.length === dPeriod && recentValues.every((value) => value !== null)
      ? recentValues.reduce<number>((sum, value) => sum + value, 0) / dPeriod
      : null;
  return { k, d };
}

/** Williams %R oscillator. Returns null until a complete, valid lookback exists. */
export function calcWilliamsR(
  closes: number[],
  highs: number[],
  lows: number[],
  period = 14,
): number | null {
  if (
    period <= 0 ||
    closes.length < period ||
    highs.length !== closes.length ||
    lows.length !== closes.length
  ) {
    return null;
  }

  const start = closes.length - period;
  let highestHigh = -Infinity;
  let lowestLow = Infinity;

  for (let i = start; i < closes.length; i++) {
    const close = closes[i];
    const high = highs[i];
    const low = lows[i];
    if (
      !Number.isFinite(close) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      high < low ||
      close < low ||
      close > high
    ) {
      return null;
    }
    highestHigh = Math.max(highestHigh, high);
    lowestLow = Math.min(lowestLow, low);
  }

  const range = highestHigh - lowestLow;
  if (!Number.isFinite(range) || range <= 0) return null;
  const value = (-100 * (highestHigh - closes.at(-1)!)) / range;
  if (Object.is(value, -0)) return 0;
  return Math.max(-100, Math.min(0, value));
}

/** Average True Range (Wilder's smoothing) */
export function calcATR(
  closes: number[],
  highs: number[],
  lows: number[],
  period = 14,
): number {
  if (closes.length < 2) return 0;
  const trs: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    const tr = Math.max(
      highs[i] - lows[i],
      Math.abs(highs[i] - closes[i - 1]),
      Math.abs(lows[i] - closes[i - 1]),
    );
    trs.push(tr);
  }
  if (trs.length < period) return trs.reduce((a, b) => a + b, 0) / trs.length || 0;
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
  }
  return atr;
}

/** Average Directional Index */
export function calcADX(
  closes: number[],
  highs: number[],
  lows: number[],
  period = 14,
): number {
  if (closes.length < period + 1) return 25;
  const trueRanges: number[] = [];
  const plusDMs: number[] = [];
  const minusDMs: number[] = [];

  for (let i = 1; i < closes.length; i++) {
    trueRanges.push(Math.max(highs[i] - lows[i], Math.abs(highs[i] - closes[i - 1]), Math.abs(lows[i] - closes[i - 1])));
    const upMove = highs[i] - highs[i - 1];
    const downMove = lows[i - 1] - lows[i];
    plusDMs.push(upMove > downMove && upMove > 0 ? upMove : 0);
    minusDMs.push(downMove > upMove && downMove > 0 ? downMove : 0);
  }

  if (trueRanges.length < period) return 25;

  // Wilder smoothing
  let smoothedTR = trueRanges.slice(0, period).reduce((a, b) => a + b, 0);
  let smoothedPlusDM = plusDMs.slice(0, period).reduce((a, b) => a + b, 0);
  let smoothedMinusDM = minusDMs.slice(0, period).reduce((a, b) => a + b, 0);

  const dxValues: number[] = [];

  for (let i = period; i < trueRanges.length; i++) {
    smoothedTR = smoothedTR - smoothedTR / period + trueRanges[i];
    smoothedPlusDM = smoothedPlusDM - smoothedPlusDM / period + plusDMs[i];
    smoothedMinusDM = smoothedMinusDM - smoothedMinusDM / period + minusDMs[i];

    const plusDI = smoothedTR > 0 ? (smoothedPlusDM / smoothedTR) * 100 : 0;
    const minusDI = smoothedTR > 0 ? (smoothedMinusDM / smoothedTR) * 100 : 0;
    const diSum = plusDI + minusDI;
    dxValues.push(diSum === 0 ? 0 : (Math.abs(plusDI - minusDI) / diSum) * 100);
  }

  if (dxValues.length < period) return dxValues.length > 0 ? dxValues[dxValues.length - 1] : 25;
  let adx = dxValues.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < dxValues.length; i++) {
    adx = (adx * (period - 1) + dxValues[i]) / period;
  }
  return adx;
}

/** Commodity Channel Index */
export function calcCCI(
  closes: number[],
  highs: number[],
  lows: number[],
  period = 20,
): number {
  if (closes.length < period) return 0;
  const tpArr: number[] = [];
  for (let i = 0; i < closes.length; i++) {
    tpArr.push((highs[i] + lows[i] + closes[i]) / 3);
  }
  const slice = tpArr.slice(-period);
  const sma = slice.reduce((a, b) => a + b, 0) / period;
  const meanDev = slice.reduce((a, v) => a + Math.abs(v - sma), 0) / period;
  if (meanDev === 0) return 0;
  return (tpArr[tpArr.length - 1] - sma) / (0.015 * meanDev);
}

/** On-Balance Volume */
export function calcOBV(closes: number[], volumes: number[]): number {
  if (closes.length < 2) return 0;
  let obv = 0;
  for (let i = 1; i < closes.length; i++) {
    if (closes[i] > closes[i - 1]) obv += volumes[i];
    else if (closes[i] < closes[i - 1]) obv -= volumes[i];
  }
  return obv;
}

/** Volume-weighted typical-price proxy over the supplied bars, without a session reset. */
export function calcVWAP(
  closes: number[],
  volumes: number[],
  highs: number[],
  lows: number[],
): number {
  if (closes.length === 0) return 0;
  let cumPV = 0;
  let cumV = 0;
  let lastValidClose = 0;
  for (let i = 0; i < closes.length; i++) {
    if (
      !Number.isFinite(closes[i]) ||
      closes[i] <= 0 ||
      !Number.isFinite(highs[i]) ||
      !Number.isFinite(lows[i]) ||
      lows[i] <= 0 ||
      highs[i] < lows[i] ||
      closes[i] < lows[i] ||
      closes[i] > highs[i]
    ) continue;
    lastValidClose = closes[i];
    if (!Number.isFinite(volumes[i]) || volumes[i] <= 0) continue;
    const tp = (highs[i] + lows[i] + closes[i]) / 3;
    cumPV += tp * volumes[i];
    cumV += volumes[i];
  }
  return cumV > 0 ? cumPV / cumV : lastValidClose;
}

export function calcMFI(
  closes: number[],
  highs: number[],
  lows: number[],
  volumes: number[],
  period = 14,
): number | null {
  if (period < 1 || closes.length < period + 1 ||
    highs.length !== closes.length || lows.length !== closes.length || volumes.length !== closes.length) return null;
  let positiveFlow = 0;
  let negativeFlow = 0;
  const start = closes.length - period - 1;
  for (let index = start + 1; index < closes.length; index++) {
    const values = [closes[index], highs[index], lows[index], volumes[index], closes[index - 1], highs[index - 1], lows[index - 1]];
    if (!values.every(Number.isFinite) || volumes[index] < 0 || lows[index] <= 0 || highs[index] < lows[index] || closes[index] < lows[index] || closes[index] > highs[index]) return null;
    const typical = (highs[index] + lows[index] + closes[index]) / 3;
    const previousTypical = (highs[index - 1] + lows[index - 1] + closes[index - 1]) / 3;
    const flow = typical * volumes[index];
    if (typical > previousTypical) positiveFlow += flow;
    else if (typical < previousTypical) negativeFlow += flow;
  }
  if (positiveFlow === 0 && negativeFlow === 0) return 50;
  if (negativeFlow === 0) return 100;
  if (positiveFlow === 0) return 0;
  const ratio = positiveFlow / negativeFlow;
  return 100 - 100 / (1 + ratio);
}

export function calcRVOL(volumes: number[], period = 20): number | null {
  if (period < 1 || volumes.length < period + 1) return null;
  const current = volumes.at(-1)!;
  const previous = volumes.slice(-period - 1, -1);
  if (!Number.isFinite(current) || current < 0 || previous.some((value) => !Number.isFinite(value) || value < 0)) return null;
  const average = previous.reduce((sum, volume) => sum + volume, 0) / period;
  return average > 0 ? current / average : null;
}

export function calcDonchian(
  highs: number[],
  lows: number[],
  period = 20,
): { upper: number; lower: number; middle: number } | null {
  if (period < 1 || highs.length !== lows.length || highs.length < period) return null;
  const recentHighs = highs.slice(-period);
  const recentLows = lows.slice(-period);
  if ([...recentHighs, ...recentLows].some((value) => !Number.isFinite(value) || value <= 0)) return null;
  const upper = Math.max(...recentHighs);
  const lower = Math.min(...recentLows);
  return { upper, lower, middle: (upper + lower) / 2 };
}

export function calcSupertrend(
  closes: number[], highs: number[], lows: number[], period = 10, multiplier = 3,
): { value: number; direction: "UP" | "DOWN" } | null {
  if (period < 1 || !Number.isFinite(multiplier) || multiplier <= 0 ||
    closes.length < period + 2 || highs.length !== closes.length || lows.length !== closes.length) return null;
  let upper = 0;
  let lower = 0;
  let direction: "UP" | "DOWN" = "UP";
  for (let index = period; index < closes.length; index++) {
    const high = highs[index];
    const low = lows[index];
    const close = closes[index];
    if (![high, low, close].every(Number.isFinite) || high < low || close < low || close > high) return null;
    const atr = calcATR(closes.slice(0, index + 1), highs.slice(0, index + 1), lows.slice(0, index + 1), period);
    const midpoint = (high + low) / 2;
    const basicUpper = midpoint + multiplier * atr;
    const basicLower = midpoint - multiplier * atr;
    const previousClose = closes[index - 1];
    const previousUpper = upper;
    const previousLower = lower;
    upper = index === period || basicUpper < previousUpper || previousClose > previousUpper ? basicUpper : previousUpper;
    lower = index === period || basicLower > previousLower || previousClose < previousLower ? basicLower : previousLower;
    if (index > period && direction === "DOWN" && close > previousUpper) direction = "UP";
    else if (index > period && direction === "UP" && close < previousLower) direction = "DOWN";
  }
  return { value: direction === "UP" ? lower : upper, direction };
}

export function calcIchimoku(
  highs: number[], lows: number[], tenkanPeriod = 9, kijunPeriod = 26, spanBPeriod = 52,
): { tenkan: number; kijun: number; spanA: number; spanB: number } | null {
  if (highs.length !== lows.length || spanBPeriod < 1 || highs.length < spanBPeriod ||
    [tenkanPeriod, kijunPeriod, spanBPeriod].some((period) => period < 1)) return null;
  const midpoint = (period: number) => {
    const rangeHighs = highs.slice(-period);
    const rangeLows = lows.slice(-period);
    if ([...rangeHighs, ...rangeLows].some((value) => !Number.isFinite(value) || value <= 0)) return null;
    return (Math.max(...rangeHighs) + Math.min(...rangeLows)) / 2;
  };
  const tenkan = midpoint(tenkanPeriod);
  const kijun = midpoint(kijunPeriod);
  const spanB = midpoint(spanBPeriod);
  if (tenkan === null || kijun === null || spanB === null) return null;
  return { tenkan, kijun, spanA: (tenkan + kijun) / 2, spanB };
}

// ─── Support / Resistance (swing-point detection) ────────────────────────────

/** Detect support and resistance levels using swing points with Fibonacci fallback */
export function findSupportResistance(closes: number[]): {
  supports: number[];
  resistances: number[];
  observedSupports: number[];
  observedResistances: number[];
  projectedSupports: number[];
  projectedResistances: number[];
} {
  const empty = {
    supports: [],
    resistances: [],
    observedSupports: [],
    observedResistances: [],
    projectedSupports: [],
    projectedResistances: [],
  };
  if (closes.length < 20) return empty;

  const swingLows: number[] = [];
  const swingHighs: number[] = [];
  const lookback = 5;

  for (let i = lookback; i < closes.length - lookback; i++) {
    let isSwingLow = true;
    let isSwingHigh = true;
    for (let j = i - lookback; j <= i + lookback; j++) {
      if (j === i) continue;
      if (closes[j] <= closes[i]) isSwingLow = false;
      if (closes[j] >= closes[i]) isSwingHigh = false;
    }
    if (isSwingLow) swingLows.push(closes[i]);
    if (isSwingHigh) swingHighs.push(closes[i]);
  }

  const currentPrice = closes[closes.length - 1];

  const observedSupports = [...new Set(swingLows
    .filter((s) => Number.isFinite(s) && s > 0 && s < currentPrice))]
    .sort((a, b) => b - a)
    .slice(0, 3);

  const observedResistances = [...new Set(swingHighs
    .filter((r) => Number.isFinite(r) && r > currentPrice))]
    .sort((a, b) => a - b)
    .slice(0, 3);
  const supports = [...observedSupports];
  const resistances = [...observedResistances];
  const projectedSupports: number[] = [];
  const projectedResistances: number[] = [];

  // Fallback: Fibonacci retracements
  if (supports.length < 3) {
    const recent = closes.slice(-60);
    const min = Math.min(...recent);
    const max = Math.max(...recent);
    const range = max - min;
    for (const fib of [0.236, 0.382, 0.5, 0.618, 0.786]) {
      const level = currentPrice - range * fib;
      if (level < currentPrice && !supports.includes(level)) {
        supports.push(level);
        projectedSupports.push(level);
        if (supports.length >= 3) break;
      }
    }
  }
  if (resistances.length < 3) {
    const recent = closes.slice(-60);
    const min = Math.min(...recent);
    const max = Math.max(...recent);
    const range = max - min;
    for (const fib of [0.786, 0.618, 0.5, 0.382, 0.236]) {
      const level = currentPrice + range * fib;
      if (level > currentPrice && !resistances.includes(level)) {
        resistances.push(level);
        projectedResistances.push(level);
        if (resistances.length >= 3) break;
      }
    }
  }

  const uniqueSupports = [...new Set(supports)]
    .filter((level) => Number.isFinite(level) && level > 0 && level < currentPrice)
    .sort((a, b) => b - a)
    .slice(0, 3);
  const uniqueResistances = [...new Set(resistances)]
    .filter((level) => Number.isFinite(level) && level > currentPrice)
    .sort((a, b) => a - b)
    .slice(0, 3);

  return {
    supports: uniqueSupports,
    resistances: uniqueResistances,
    observedSupports,
    observedResistances,
    projectedSupports: projectedSupports
      .filter((level) => Number.isFinite(level) && level > 0 && level < currentPrice)
      .sort((a, b) => b - a)
      .slice(0, 3),
    projectedResistances: projectedResistances
      .filter((level) => Number.isFinite(level) && level > currentPrice)
      .sort((a, b) => a - b)
      .slice(0, 3),
  };
}

// ─── Regime Detection ────────────────────────────────────────────────────────

/** Detect market regime: trending up, trending down, ranging, or high volatility */
export function detectRegime(
  closes: number[],
  volatility: number,
): "TRENDING_UP" | "TRENDING_DOWN" | "RANGING" | "HIGH_VOLATILITY" {
  if (volatility > 30) return "HIGH_VOLATILITY";
  const sma20 = calcSMA(closes, 20);
  const sma50 = calcSMA(closes, 50);
  const slope = (sma20 - sma50) / sma50 * 100;
  if (slope > 2) return "TRENDING_UP";
  if (slope < -2) return "TRENDING_DOWN";
  return "RANGING";
}

// ─── Prediction Models ───────────────────────────────────────────────────────

function predictRidgeRegression(closes: number[], horizon: number): number {
  const n = closes.length;
  if (n < 10) return closes[n - 1] || 0;

  const window = closes.slice(-Math.min(60, n));
  const wLen = window.length;
  const alpha = 1.0;

  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  for (let i = 0; i < wLen; i++) {
    sumX += i;
    sumY += window[i];
    sumXY += i * window[i];
    sumX2 += i * i;
  }

  const denom = wLen * sumX2 - sumX * sumX + alpha * wLen;
  const slope = denom === 0 ? 0 : (wLen * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / wLen;

  const predicted = slope * (wLen - 1 + horizon) + intercept;
  const current = closes[n - 1];
  return Math.max(current * 0.7, Math.min(current * 1.3, predicted));
}

function predictMomentum(closes: number[], horizon: number): number {
  if (closes.length < 10) return closes[closes.length - 1] || 0;
  const current = closes[closes.length - 1];
  const past = closes[closes.length - 10];
  if (past <= 0) return current;
  const dailyRate = Math.pow(current / past, 1 / 10) - 1;
  const dampedRate = dailyRate * 0.5;
  return current * Math.pow(1 + dampedRate, horizon);
}

function predictMeanReversion(closes: number[], horizon: number): number {
  const current = closes[closes.length - 1] || 0;
  const sma50 = calcSMA(closes, 50);
  const diff = sma50 - current;
  const reversionRate = 0.04; // 4% daily reversion (realistic)
  return current + diff * (1 - Math.pow(1 - reversionRate, horizon));
}

function predictEMAProjection(closes: number[], horizon: number): number {
  if (closes.length < 2) return closes[closes.length - 1] || 0;
  const ema10 = calcEMA(closes, 10);
  const ema20 = calcEMA(closes, 20);
  const diff = ema10 - ema20;
  // Exponential decay: converge toward EMA20
  const decayRate = 0.05;
  const convergence = 1 - Math.pow(1 - decayRate, horizon);
  const current = closes[closes.length - 1];
  return current + diff * convergence;
}

// ─── Interpolation (Numeric) ────────────────────────────────────────────────

function interpolateNumericValues(xs: number[], ys: number[], targets: number[]): number[] {
  return targets.map((tx) => {
    if (tx <= xs[0]) return ys[0];
    if (tx >= xs[xs.length - 1]) return ys[ys.length - 1];

    let i = 0;
    for (let j = 0; j < xs.length - 1; j++) {
      if (tx >= xs[j] && tx <= xs[j + 1]) { i = j; break; }
    }

    const h = xs[i + 1] - xs[i];
    if (h === 0) return ys[i];

    const t = (tx - xs[i]) / h;
    return ys[i] + t * (ys[i + 1] - ys[i]);
  });
}

export function interpolatePredictions(
  basePredictions: HorizonPrediction[],
  targetCount: number,
): HorizonPrediction[] {
  if (basePredictions.length < 2) return basePredictions;

  const minHorizon = basePredictions[0].horizonDays;
  const maxHorizon = basePredictions[basePredictions.length - 1].horizonDays;

  const step = (maxHorizon - minHorizon) / (targetCount - 1);
  const targetHorizons = Array.from({ length: targetCount }, (_, i) => Math.round(minHorizon + i * step));

  const xs = basePredictions.map((p) => p.horizonDays);
  const currentPrice = basePredictions[0].expectedPrice / (1 + basePredictions[0].expectedReturnPercent / 100);

  const interpExpected = interpolateNumericValues(xs, basePredictions.map((p) => p.expectedPrice), targetHorizons);
  const interpLower = interpolateNumericValues(xs, basePredictions.map((p) => p.lowerBand), targetHorizons);
  const interpUpper = interpolateNumericValues(xs, basePredictions.map((p) => p.upperBand), targetHorizons);
  const interpScore = interpolateNumericValues(xs, basePredictions.map((p) => p.evaluationScore ?? 0), targetHorizons);
  const interpMape = interpolateNumericValues(xs, basePredictions.map((p) => p.mape ?? 0), targetHorizons);

  return targetHorizons.map((h, i) => ({
    horizonDays: h,
    expectedPrice: interpExpected[i],
    lowerBand: interpLower[i],
    upperBand: interpUpper[i],
    expectedReturnPercent: ((interpExpected[i] - currentPrice) / currentPrice) * 100,
    evaluationScore: basePredictions.some(p => p.evaluationScore === null) ? null : Math.max(10, Math.min(99, interpScore[i])),
    mape: basePredictions.some(p => p.mape === null) ? null : interpMape[i],
    models: basePredictions[Math.min(i, basePredictions.length - 1)].models,
  }));
}

// ─── Forecast evaluation ────────────────────────────────────────────────────

const FORECAST_MODELS: Array<{ name: MLModelName; fn: (closes: number[], horizon: number) => number }> = [
  { name: "RidgeRegression", fn: predictRidgeRegression },
  { name: "MomentumExtrapolation", fn: predictMomentum },
  { name: "MeanReversion", fn: predictMeanReversion },
  { name: "EMA_Projection", fn: predictEMAProjection },
];

function boundedPrediction(fn: (c: number[], h: number) => number, closes: number[], horizon: number) {
  const current = closes[closes.length - 1];
  return Math.max(current * 0.5, Math.min(current * 1.5, fn(closes, horizon)));
}

function evaluationPoints(length: number, horizon: number) {
  return [...new Set([0.5, 0.6, 0.7, 0.8, 0.9, 0.95].map(fraction => Math.floor(length * fraction)))].filter(i => i >= 29 && i + horizon < length);
}

function modelWeights(closes: number[], horizon: number) {
  const points = evaluationPoints(closes.length, horizon);
  const evaluated = FORECAST_MODELS.map(model => {
    const errors = points.map(i => {
      const predicted = boundedPrediction(model.fn, closes.slice(0, i + 1), horizon);
      const actual = closes[i + horizon];
      return Math.abs(predicted - actual) / actual * 100;
    });
    const mape = errors.length ? errors.reduce((sum, error) => sum + error, 0) / errors.length : null;
    return { ...model, mape, inverseError: mape === null ? 1 : 1 / Math.max(mape, 0.1) };
  });
  const total = evaluated.reduce((sum, model) => sum + model.inverseError, 0);
  return evaluated.map(model => ({ ...model, weight: model.inverseError / total }));
}

async function calculateEnsemblePrediction(closes: number[], horizon: number): Promise<HorizonPrediction> {
  const currentPrice = closes[closes.length - 1];
  const weights = modelWeights(closes, horizon);
  const models = weights.map(model => ({ model: model.name, prediction: boundedPrediction(model.fn, closes, horizon), weight: model.weight, mape: model.mape }));
  const expectedPrice = models.reduce((sum, model) => sum + model.prediction * model.weight, 0);
  const points = evaluationPoints(closes.length, horizon);
  let totalError = 0;
  let directionMatches = 0;
  // At each historical origin, fit weights using that origin's past only.
  for (const i of points) {
    const past = closes.slice(0, i + 1);
    const predicted = modelWeights(past, horizon).reduce((sum, model) => sum + boundedPrediction(model.fn, past, horizon) * model.weight, 0);
    const actual = closes[i + horizon];
    totalError += Math.abs(predicted - actual) / actual * 100;
    if (Math.sign(predicted - closes[i]) === Math.sign(actual - closes[i])) directionMatches++;
  }
  const mape = points.length ? totalError / points.length : null;
  // Heuristic dispersion only: these are not calibrated confidence intervals.
  const dailyVolatility = calcVolatility(closes) / 100 / Math.sqrt(252);
  const bandWidth = currentPrice * dailyVolatility * Math.sqrt(horizon);
  return {
    horizonDays: horizon, expectedPrice,
    lowerBand: Math.max(0, expectedPrice - bandWidth), upperBand: expectedPrice + bandWidth,
    expectedReturnPercent: (expectedPrice / currentPrice - 1) * 100,
    evaluationScore: points.length ? Math.max(10, Math.min(99, directionMatches / points.length * 100 - (mape ?? 0) * 3)) : null,
    mape, models, evaluationSamples: points.length,
  };
}

// ─── Risk Management ─────────────────────────────────────────────────────────

function computeRiskManagement(currentPrice: number, supports: number[], resistances: number[], atr: number): EngineResult["riskManagement"] {
  const range = Math.max(atr, currentPrice * 0.01);
  const support = supports.filter(price => price > 0 && price < currentPrice).sort((a, b) => b - a)[0];
  const resistance = resistances.filter(price => price * 0.98 > currentPrice).sort((a, b) => a - b)[0];
  const suggestedStopLoss = Math.max(currentPrice * 0.01, support ? support * 0.98 : currentPrice - 2 * range);
  const suggestedTakeProfit = resistance ? resistance * 0.98 : currentPrice + 3 * range;
  return { suggestedStopLoss, suggestedTakeProfit, suggestedPositionSize: null, riskRewardRatio: (suggestedTakeProfit - currentPrice) / (currentPrice - suggestedStopLoss) };
}

// ─── Main AI Engine ──────────────────────────────────────────────────────────

export async function runAIEngine(
  history: AnalysisCandle[],
  _symbol: string,
  dataCount: number = 252,
  currency: string = "—",
): Promise<EngineResult> {
  if (!Number.isInteger(dataCount) || dataCount < 50 || dataCount > 1250) throw new Error("Veri sayısı 50–1250 arasında olmalıdır.");
  const slicedHistory = history.slice(-dataCount);
  validateAnalysisCandles(slicedHistory);
  if (slicedHistory.length < 50) {
    throw new Error("Analiz için en az 50 günlük geçmiş veri gereklidir.");
  }

  const closes = slicedHistory.map((h) => h.close);
  const volumes = slicedHistory.map((h) => h.volume || 0);
  const currentPrice = closes[closes.length - 1];

  const highs = slicedHistory.map(c => c.high);
  const lows = slicedHistory.map(c => c.low);

  // Core indicators
  const rsi = calcRSI(closes, 14);
  const sma20 = calcSMA(closes, 20);
  const sma50 = calcSMA(closes, 50);
  const macdResult = calcMACD(closes);
  const stochastic = calcStochastic(closes, highs, lows, 14, 3);
  const adx = calcADX(closes, highs, lows, 14);
  const cci = calcCCI(closes, highs, lows, 20);
  const obv = calcOBV(closes, volumes);
  const vwap = calcVWAP(closes, volumes, highs, lows);
  const mfi = calcMFI(closes, highs, lows, volumes, 14);
  const rvol = calcRVOL(volumes, 20);
  const supertrend = calcSupertrend(closes, highs, lows, 10, 3);
  const ichimoku = calcIchimoku(highs, lows, 9, 26, 52);
  const atr = calcATR(closes, highs, lows, 14);
  const volatility = calcVolatility(closes);
  const regime = detectRegime(closes, volatility);

  // Trend
  const trend: "YÜKSELEN" | "DÜŞEN" | "YATAY" = sma20 > sma50 ? "YÜKSELEN" : sma20 < sma50 * 0.95 ? "DÜŞEN" : "YATAY";

  // Support / resistance
  const {
    supports,
    resistances,
    observedSupports,
    observedResistances,
    projectedSupports,
    projectedResistances,
  } = findSupportResistance(closes);

  // Predictions
  const horizons = [1, 2, 3, 5, 7, 10, 15, 20, 30, 40, 60, 80, 120];
  const basePredictions = await Promise.all(horizons.map((h) => calculateEnsemblePrediction(closes, h)));
  const predictions = basePredictions;

  // ── Scoring ──────────────────────────────────────────────────────────────
  let score = 50;

  // RSI
  if (rsi < 30) score += 15;
  else if (rsi > 70) score -= 15;

  // MACD
  if (macdResult.macd > macdResult.signal) score += 10;
  else score -= 10;

  // Trend
  if (trend === "YÜKSELEN") score += 10;
  if (trend === "DÜŞEN") score -= 10;

  // 20-day prediction
  const pred20 = predictions.reduce((best, p) => {
    const diff = Math.abs(p.horizonDays - 20);
    return diff < Math.abs(best.horizonDays - 20) ? p : best;
  }, predictions[0]);
  if (pred20) {
    if (pred20.expectedReturnPercent > 3) score += 15;
    else if (pred20.expectedReturnPercent < -3) score -= 15;
    if (pred20.mape !== null && pred20.mape > 10) {
      score = score > 50 ? score - 10 : score + 10;
    }
  }

  // Stochastic
  if (stochastic.k !== null && stochastic.d !== null) {
    if (stochastic.k < 20 && stochastic.d < 20) score += 10;
    if (stochastic.k > 80 && stochastic.d > 80) score -= 10;
  }

  // ADX (trend strength amplifier)
  if (adx > 25 && trend === "YÜKSELEN") score += 5;
  if (adx > 25 && trend === "DÜŞEN") score -= 5;

  // CCI
  if (cci < -100) score += 5;
  if (cci > 100) score -= 5;

  // Volume confirmation
  if (obv > 0 && trend === "YÜKSELEN") score += 5;
  if (obv < 0 && trend === "DÜŞEN") score -= 5;

  if (regime === "RANGING" && score >= 60) score -= 5;

  // ── Decision ─────────────────────────────────────────────────────────────
  let decision: "AL" | "SAT" | "BEKLE" = "BEKLE";
  if (score >= 60) decision = "AL";
  else if (score <= 40) decision = "SAT";

  const volatilityGateApplied =
    decision === "AL" && (regime === "HIGH_VOLATILITY" || volatility > 25);
  if (volatilityGateApplied) decision = "BEKLE";

  const signalScore = Math.max(0, Math.min(100, score));

  const riskManagement = computeRiskManagement(currentPrice, supports, resistances, atr);

  return {
    asOf: slicedHistory.at(-1)?.date,
    ruleVersion: SIGNAL_RULE_VERSION,
    decisionReason: volatilityGateApplied ? "HIGH_VOLATILITY_GATE" : "SCORE_THRESHOLD",
    decision,
    signalScore,
    currency,
    rawScore: score,
    currentPrice,
    currentPriceText: slicedHistory.at(-1)?.decimalText?.close,
    volatility,
    trend,
    predictions,
    indicators: {
      rsi,
      macd: macdResult.macd,
      macdSignal: macdResult.signal,
      sma20,
      sma50,
      stochastic,
      adx,
      cci,
      obv,
      vwap,
      atr,
      mfi,
      rvol,
      supertrend,
      ichimoku,
    },
    regime,
    riskManagement,
    supportLevels: supports,
    resistanceLevels: resistances,
    observedSupportLevels: observedSupports,
    observedResistanceLevels: observedResistances,
    projectedSupportLevels: projectedSupports,
    projectedResistanceLevels: projectedResistances,
    interpolatedPredictions: predictions,
    basePredictions,
  };
}

// ─── Simple Technical Engine (lightweight scanner) ───────────────────────────

export function runSimpleTechnicalEngine(
  history: AnalysisCandle[],
  _symbol: string,
): SimpleTechnicalResult {
  validateAnalysisCandles(history);
  const closes = history.map((h) => h.close);
  const currentPrice = closes[closes.length - 1];

  const highs = history.map((h) => h.high);
  const lows = history.map((h) => h.low);

  const rsi = calcRSI(closes, 14);
  const sma20 = calcSMA(closes, 20);
  const sma50 = calcSMA(closes, 50);
  const macdResult = calcMACD(closes);
  const stochastic = calcStochastic(closes, highs, lows, 14, 3);
  const adx = calcADX(closes, highs, lows, 14);
  const volatility = calcVolatility(closes);

  const trend: "YÜKSELEN" | "DÜŞEN" | "YATAY" = sma20 > sma50 ? "YÜKSELEN" : sma20 < sma50 * 0.95 ? "DÜŞEN" : "YATAY";

  let score = 50;
  const explanation: string[] = [];

  // RSI
  if (rsi < 30) { score += 15; explanation.push("RSI aşırı satım koşulunda (+15)"); }
  else if (rsi > 70) { score -= 15; explanation.push("RSI aşırı alım koşulunda (-15)"); }

  // MACD
  if (macdResult.macd > macdResult.signal) { score += 10; explanation.push("MACD sinyalin üzerinde (+10)"); }
  else { score -= 10; explanation.push("MACD sinyalin altında (-10)"); }

  // Trend
  if (trend === "YÜKSELEN") { score += 10; explanation.push("SMA20, SMA50 üzerinde (+10)"); }
  else if (trend === "DÜŞEN") { score -= 10; explanation.push("SMA20, SMA50'nin belirgin altında (-10)"); }

  // Price-SMA divergence
  if (currentPrice < sma20 * 0.95) { score += 10; explanation.push("Fiyat SMA20'nin %5 altında (+10)"); }
  else if (currentPrice > sma20 * 1.05) { score -= 10; explanation.push("Fiyat SMA20'nin %5 üzerinde (-10)"); }

  // Stochastic
  if (stochastic.k !== null && stochastic.d !== null) {
    if (stochastic.k < 20 && stochastic.d < 20) { score += 5; explanation.push("Stochastic aşırı satımda (+5)"); }
    if (stochastic.k > 80 && stochastic.d > 80) { score -= 5; explanation.push("Stochastic aşırı alımda (-5)"); }
  }

  // ADX
  if (adx > 25 && trend === "YÜKSELEN") { score += 5; explanation.push("ADX yükselen trendi doğruluyor (+5)"); }
  if (adx > 25 && trend === "DÜŞEN") { score -= 5; explanation.push("ADX düşen trendi doğruluyor (-5)"); }

  let decision: "AL" | "SAT" | "BEKLE" = "BEKLE";
  if (score >= 60) decision = "AL";
  else if (score <= 40) decision = "SAT";

  if (decision === "AL" && volatility > 25) { decision = "BEKLE"; explanation.push("Volatilite güvenlik eşiği AL kararını BEKLE olarak sınırladı"); }

  explanation.push(decision === "AL" ? "Puan eşiği ≥60" : decision === "SAT" ? "Puan eşiği ≤40" : "Puan eşikleri arasında: BEKLE");
  return { decision, rawScore: score, currentPrice, explanation };
}
