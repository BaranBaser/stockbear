import { afterEach, describe, expect, it, vi } from "vitest";
import { loadNews, loadCalendar, formatCalendarEvent } from "../content-feed";
import { fetchJson, createResourceLoader } from "../http";
import { scanPage } from "../technical-scan";
import { BIST_SYMBOLS, GLOBAL_SYMBOLS } from "../instruments";
import { collectQuotes } from "../market-feed";
afterEach(() => vi.useRealTimers());
const json = (value: unknown) =>
  new Response(JSON.stringify(value), {
    headers: { "Content-Type": "application/json" },
  });
describe("real content versus unavailable or empty feeds", () => {
  it("never fabricates a headline or scheduled event after provider failures", async () => {
    const fail = vi.fn(async () => new Response("offline", { status: 503 }));
    const news = await loadNews("THYAO", fail);
    const calendar = await loadCalendar(fail);
    expect(news.status).toBe("error");
    expect(news.items).toEqual([]);
    expect(news.asOf).toBeNull();
    expect(calendar.status).toBe("error");
    expect(calendar.items).toEqual([]);
    expect((await loadNews("", async () => json({ news: [] }))).status).toBe(
      "empty",
    );
    expect((await loadCalendar(async () => json([]))).status).toBe("empty");
  });
  it("labels partial news and only includes validated real headlines", async () => {
    let calls = 0;
    const feed = await loadNews("", async () =>
      ++calls === 1
        ? json({
            news: [
              {
                title: "Actual headline",
                publisher: "Provider",
                link: "https://example.com/a",
                providerPublishTime: 1780000000,
              },
            ],
          })
        : new Response("fail", { status: 500 }),
    );
    expect(feed.status).toBe("partial");
    expect(feed.items).toHaveLength(1);
    expect(feed.items[0].source).toBe("Provider");
    expect(feed.items[0].publishedAt).toBe(
      new Date(1780000000000).toISOString(),
    );
  });
  it("rejects malformed provider shapes instead of rendering them as content", async () => {
    expect(
      (await loadNews("THYAO", async () => json({ news: [{ title: "fake" }] })))
        .status,
    ).toBe("error");
    expect(
      (
        await loadCalendar(async () =>
          json([{ title: "Bad", date: "invalid" }]),
        )
      ).status,
    ).toBe("error");
  });
  it("uses Istanbul time and the correct next-day date regardless of server timezone", () => {
    const original = process.env.TZ;
    const input = {
      title: "Meeting",
      date: "2026-01-01T22:30:00Z",
      country: "US",
      impact: "High",
      forecast: "",
      previous: "",
    };
    try {
      process.env.TZ = "UTC";
      const utc = formatCalendarEvent(input);
      process.env.TZ = "America/New_York";
      const other = formatCalendarEvent(input);
      expect(utc).toEqual(other);
      expect(utc.time).toBe("01:30");
      expect(utc.date).toMatch(/^02 /);
      expect(utc.startsAt).toBe("2026-01-01T22:30:00.000Z");
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });
});
describe("whole request deadlines and bounded process caches", () => {
  it("times out body decoding, cancels transport and cleans up the timer", async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | null | undefined;
    const response = json({});
    vi.spyOn(response, "json").mockReturnValue(new Promise(() => {}));
    const pending = expect(
      fetchJson("https://example.com", {}, 50, async (_url, init) => {
        signal = init?.signal;
        return response;
      }),
    ).rejects.toThrow("zaman aşımı");
    await vi.advanceTimersByTimeAsync(51);
    await pending;
    expect(signal?.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("cleans up on success and rejection and does not retry a failed call", async () => {
    vi.useFakeTimers();
    expect(
      await fetchJson("https://example.com", {}, 50, async () =>
        json({ ok: true }),
      ),
    ).toEqual({ ok: true });
    const reject = vi.fn(async () => {
      throw Error("offline");
    });
    await expect(
      fetchJson("https://example.com", {}, 50, reject),
    ).rejects.toThrow("offline");
    expect(reject).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("deduplicates in-flight work, caches results and temporarily breaks repeated failures", async () => {
    vi.useFakeTimers();
    let complete!: (value: number) => void;
    const source = vi.fn(
      () =>
        new Promise<number>((resolve) => {
          complete = resolve;
        }),
    );
    const load = createResourceLoader(source, 100, 1);
    const first = load("a"),
      duplicate = load("a");
    await expect(load("b")).rejects.toThrow("meşgul");
    complete(1);
    expect(await first).toBe(1);
    expect(await duplicate).toBe(1);
    expect(await load("a")).toBe(1);
    expect(source).toHaveBeenCalledOnce();
    const fail = vi.fn(async () => {
      throw Error("offline");
    });
    const broken = createResourceLoader(fail, 100);
    for (let i = 0; i < 3; i++)
      await expect(broken("x")).rejects.toThrow("offline");
    await expect(broken("x")).rejects.toThrow("geçici");
    expect(fail).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(30_001);
    await expect(broken("x")).rejects.toThrow("offline");
    expect(fail).toHaveBeenCalledTimes(4);
  });
  it("enforces the total quote collection deadline even if a loader never settles", async () => {
    vi.useFakeTimers();
    const load = vi.fn(() => new Promise<never>(() => {}));
    const assertion = expect(
      collectQuotes(["THYAO", "GARAN"], load, 1, 50),
    ).rejects.toThrow("Piyasa verisi");
    await vi.advanceTimersByTimeAsync(51);
    await assertion;
    expect(load).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
describe("explicit paginated technical coverage", () => {
  it("can select THYAO outside the original first 80 and reports failures separately", async () => {
    const universe = [...BIST_SYMBOLS, ...GLOBAL_SYMBOLS];
    const offset = universe.indexOf("THYAO");
    expect(offset).toBeGreaterThan(80);
    const page = await scanPage(
      universe,
      async (symbol) => {
        if (symbol !== "THYAO") throw Error("missing");
        return {
          symbol,
          currency: "TRY",
          analysis: { decision: "AL", rawScore: 60, currentPrice: 100 },
        };
      },
      offset,
      3,
    );
    expect(page.items.map((x) => x.symbol)).toEqual(["THYAO"]);
    expect(page.loadedCount).toBe(1);
    expect(page.failedSymbols).toHaveLength(2);
    expect(page.requestedSymbols[0]).toBe("THYAO");
    expect(page.nextOffset).toBe(offset + 3);
  });
  it("reports time-budget skipped symbols and always returns within the page deadline", async () => {
    vi.useFakeTimers();
    const universe = Array.from({ length: 20 }, (_, i) => String(i));
    const pending = scanPage(universe, () => new Promise(() => {}), 0, 20, 50);
    await vi.advanceTimersByTimeAsync(51);
    const page = await pending;
    expect(page.failedSymbols).toHaveLength(10);
    expect(page.skippedSymbols).toHaveLength(10);
    expect(page.loadedCount).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
