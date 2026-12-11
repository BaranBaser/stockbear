import { expect, it, vi } from "vitest";
import {
  createKronosProvider,
  parseKronosPredictions,
  readKronosConfig,
} from "../kronos.server";

const config = { url: "https://example.com/predict", version: "test-revision" };
const candle = {
  time: 1_800_000_000,
  open: 100,
  high: 102,
  low: 98,
  close: 101,
};
const forecast = (...candles: unknown[]) => ({ forecast: { candles } });

it("requires a credential-free HTTPS origin and explicit version", () => {
  expect(readKronosConfig({})).toBeNull();
  expect(
    readKronosConfig({
      KRONOS_PREDICT_URL: "http://example.com",
      KRONOS_MODEL_VERSION: "rev",
    }),
  ).toBeNull();
  expect(
    readKronosConfig({
      KRONOS_PREDICT_URL: "https://example.com/?key=demo",
      KRONOS_MODEL_VERSION: "rev",
    }),
  ).toBeNull();
  expect(
    readKronosConfig({
      KRONOS_PREDICT_URL: config.url,
      KRONOS_MODEL_VERSION: config.version,
    }),
  ).toEqual(config);
});

it("verifies the entire horizon, time ordering and candle geometry", () => {
  expect(parseKronosPredictions(forecast(candle), 1)[0]?.close).toBe(101);
  expect(() => parseKronosPredictions(forecast(candle), 2)).toThrow();
  expect(() => parseKronosPredictions(forecast(candle, candle), 2)).toThrow();
  expect(() =>
    parseKronosPredictions(forecast({ ...candle, high: 99 }), 1),
  ).toThrow();
});

it("retries a transient status once and returns the configured model revision", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json(forecast(candle)));
  expect(
    await createKronosProvider(fetcher)(config, "THYAO.IS", 1),
  ).toMatchObject({ model: "Kronos · test-revision" });
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("rejects malformed results without retrying them and opens a provider-wide circuit", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(async () => Response.json(forecast()));
  const provider = createKronosProvider(fetcher);
  for (const symbol of ["A", "B", "C", "D"]) {
    await expect(provider(config, symbol, 1)).rejects.toThrow();
  }
  expect(fetcher).toHaveBeenCalledTimes(3);
});
