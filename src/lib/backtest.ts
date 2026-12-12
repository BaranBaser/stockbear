import {
  runAIEngine,
  validateAnalysisCandles,
  type AnalysisCandle,
} from "./ml.engine";

type Candle = AnalysisCandle & { open: number; date: string; partial?: boolean };
type Predictor = (
  past: Candle[],
  horizon: number,
  symbol: string,
) => Promise<number>;
export type BacktestCosts = {
  commissionBps: number;
  spreadBps: number;
  slippageBps: number;
};

export type BacktestPoint = {
  originDate: string;
  date: string;
  currentPrice: number;
  predicted: number;
  actualAtHorizon: number;
  entryPrice: number;
  invested: boolean;
  tradeReturn: number;
  netTradeReturn: number | null;
};

const predict: Predictor = async (past, horizon, symbol) => {
  const result = await runAIEngine(past, symbol, past.length);
  const forecast = result.predictions.find((p) => p.horizonDays === horizon);
  if (!forecast) throw new Error("Tahmin ufku bulunamadı.");
  return forecast.expectedPrice;
};

export async function runWalkForwardBacktest(
  history: Candle[],
  symbol: string,
  predictor: Predictor = predict,
  costs?: BacktestCosts,
) {
  validateAnalysisCandles(history);
  if (history.some((candle) => candle.partial))
    throw new Error("Kısmi seans mumları backtest verisine alınamaz.");
  if (costs && [costs.commissionBps, costs.spreadBps, costs.slippageBps].some(
    (value) => !Number.isFinite(value) || value < 0 || value > 1000,
  )) throw new Error("Masraf varsayımları 0–1000 baz puan arasında olmalıdır.");
  // Commission and slippage are per side; spread is the full bid/ask width.
  const sideCost = costs ? (costs.commissionBps + costs.slippageBps + costs.spreadBps / 2) / 10_000 : 0;
  const netReturn = (entry: number, exit: number) =>
    (exit * (1 - sideCost) / (entry * (1 + sideCost)) - 1) * 100;
  const horizon = 5;
  const heldOutStart = Math.floor(history.length * 0.8);
  const start = Math.max(50, Math.floor(history.length / 2));
  if (start + horizon >= history.length)
    throw new Error("Backtest için yeterli geçmiş veri bulunamadı.");
  if (
    history.some(
      (c, i) =>
        !Number.isFinite(Date.parse(c.date)) ||
        Date.parse(c.date) > Date.now() ||
        (i > 0 && Date.parse(c.date) <= Date.parse(history[i - 1].date)) ||
        !Number.isFinite(c.open) ||
        c.open <= 0 ||
        c.open < c.low ||
        c.open > c.high,
    )
  ) {
    throw new Error("Backtest için sıralı ve geçerli OHLCV verisi gerekir.");
  }
  const points: BacktestPoint[] = [];
  let capital = 1;
  let matches = 0;
  let error = 0;
  let absoluteError = 0;
  let squaredError = 0;
  let baselineNaiveError = 0;
  let scaledError = 0;
  let scaledErrorSamples = 0;
  let peakCapital = 1;
  let maxDrawdown = 0;
  for (let i = start; i + horizon < history.length; i += horizon) {
    const past = history.slice(0, i + 1);
    const predicted = await predictor(past, horizon, symbol);
    if (!Number.isFinite(predicted) || predicted <= 0)
      throw new Error("Geçersiz backtest tahmini.");
    const currentPrice = history[i].close;
    const actualAtHorizon = history[i + horizon].close;
    // The signal is known after the origin close; execution starts next session.
    const entryPrice = history[i + 1].open;
    const invested = predicted > currentPrice;
    const tradeReturn = invested ? (actualAtHorizon / entryPrice - 1) * 100 : 0;
    const netTradeReturn = !costs ? null : invested
      ? netReturn(entryPrice, actualAtHorizon)
      : 0;
    capital *= 1 + tradeReturn / 100;
    peakCapital = Math.max(peakCapital, capital);
    maxDrawdown = Math.max(maxDrawdown, ((peakCapital - capital) / peakCapital) * 100);
    if (
      Math.sign(predicted - currentPrice) ===
      Math.sign(actualAtHorizon - currentPrice)
    )
      matches++;
    const absoluteForecastError = Math.abs(predicted - actualAtHorizon);
    error += (absoluteForecastError / actualAtHorizon) * 100;
    absoluteError += absoluteForecastError;
    squaredError += absoluteForecastError ** 2;
    baselineNaiveError += Math.abs(currentPrice - actualAtHorizon);
    const naiveScale = past.slice(1).reduce(
      (sum, candle, index) => sum + Math.abs(candle.close - past[index].close),
      0,
    ) / (past.length - 1);
    if (naiveScale > 0) {
      scaledError += absoluteForecastError / naiveScale;
      scaledErrorSamples++;
    }
    points.push({
      originDate: history[i].date,
      date: history[i + horizon].date,
      currentPrice,
      predicted,
      actualAtHorizon,
      entryPrice,
      invested,
      tradeReturn,
      netTradeReturn,
    });
  }
  // Origins crossing the split are not part of either reported split.
  const heldOutPoints = points.filter(({ originDate }) => originDate >= history[heldOutStart].date);
  const heldOutSampleCount = heldOutPoints.length;
  const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const compoundNet = (trades: BacktestPoint[]) => costs
    ? (trades.reduce((balance, point) => balance * (1 + point.netTradeReturn! / 100), 1) - 1) * 100
    : null;
  const netBuyHold = (period: BacktestPoint[]) => costs
    ? netReturn(period[0].entryPrice, period[period.length - 1].actualAtHorizon)
    : null;
  return {
    points,
    costs: costs ?? null,
    strategyNetReturn: compoundNet(points),
    buyHoldNetReturn: netBuyHold(points),
    heldOutSampleCount,
    heldOutFrom: history[heldOutStart].date,
    heldOut: heldOutSampleCount >= 3 ? {
      mae: average(heldOutPoints.map((point) => Math.abs(point.predicted - point.actualAtHorizon))),
      baselineNaiveMae: average(heldOutPoints.map((point) => Math.abs(point.currentPrice - point.actualAtHorizon))),
      directionAccuracy: average(heldOutPoints.map((point) => Number(
        Math.sign(point.predicted - point.currentPrice) === Math.sign(point.actualAtHorizon - point.currentPrice),
      ))) * 100,
      strategyNetReturn: compoundNet(heldOutPoints),
      buyHoldNetReturn: netBuyHold(heldOutPoints),
    } : null,
    directionAccuracy: (matches / points.length) * 100,
    mape: error / points.length,
    mae: absoluteError / points.length,
    rmse: Math.sqrt(squaredError / points.length),
    mase: scaledErrorSamples > 0 ? scaledError / scaledErrorSamples : null,
    baselineNaiveMae: baselineNaiveError / points.length,
    strategyReturn: (capital - 1) * 100,
    maxDrawdown,
    buyHoldReturn:
      (points[points.length - 1].actualAtHorizon / history[start + 1].open -
        1) *
      100,
    trades: points.filter((point) => point.invested).length,
    horizon,
    startDate: history[start + 1].date,
    endDate: points[points.length - 1].date,
  };
}
