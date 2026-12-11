import { z } from "zod";
import { fetchJson } from "./http";

const candle = z
  .object({
    time: z.number().int().positive().max(8.64e12),
    open: z.number().finite().positive(),
    high: z.number().finite().positive(),
    low: z.number().finite().positive(),
    close: z.number().finite().positive(),
  })
  .refine(
    (c) =>
      c.low <= Math.min(c.open, c.close) && c.high >= Math.max(c.open, c.close),
  );
const payload = z.object({
  forecast: z.object({ candles: z.array(candle).min(1).max(120) }),
});

export function readKronosConfig(env: NodeJS.ProcessEnv) {
  const version = env.KRONOS_MODEL_VERSION?.trim();
  const endpoint = env.KRONOS_PREDICT_URL?.trim();
  if (!endpoint || !version || !/^[\w.+-]{1,80}$/.test(version)) return null;
  try {
    const url = new URL(endpoint);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      return null;
    return { url: url.href, version };
  } catch {
    return null;
  }
}

export function parseKronosPredictions(value: unknown, horizon: number) {
  const {
    forecast: { candles },
  } = payload.parse(value);
  if (
    candles.length !== horizon ||
    candles.some((c, i) => i > 0 && c.time <= candles[i - 1].time)
  ) {
    throw new Error("Geçersiz tahmin sırası veya ufku.");
  }
  return candles.map(({ time, ...prices }) => ({
    timestamp: new Date(time * 1000).toISOString(),
    ...prices,
  }));
}

export function createKronosProvider(fetcher: typeof fetch = fetch) {
  let failures = 0;
  let openUntil = 0;
  let active = 0;
  return async (
    config: NonNullable<ReturnType<typeof readKronosConfig>>,
    symbol: string,
    horizon: number,
  ) => {
    if (openUntil > Date.now() || active >= 3)
      throw new Error("Kronos geçici olarak kullanılamıyor.");
    active++;
    try {
      const request = () =>
        fetchJson(
          config.url,
          {
            method: "POST",
            redirect: "error",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              provider: "yahoo",
              symbol,
              interval: "1d",
              horizon,
              model: "small",
            }),
          },
          8_000,
          fetcher,
        );
      let value: unknown;
      try {
        value = await request();
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (
          !/zaman aşımı|\((?:429|5\d\d)\)/.test(message) &&
          !(error instanceof TypeError)
        )
          throw error;
        await new Promise((resolve) => setTimeout(resolve, 350));
        value = await request();
      }
      const predictions = parseKronosPredictions(value, horizon);
      failures = 0;
      return { model: `Kronos · ${config.version}`, predictions };
    } catch {
      if (++failures >= 3) openUntil = Date.now() + 30_000;
      throw new Error(
        "Kronos verisi doğrulanamadı veya sağlayıcıya ulaşılamadı.",
      );
    } finally {
      active--;
    }
  };
}

export const requestKronos = createKronosProvider();
