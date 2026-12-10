import { describe, expect, it } from "vitest";
import { compareChartPings, createChartPingStore } from "../chart-pings";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    values,
    storage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  };
}

const id = (value: number) => `00000000-0000-4000-8000-${value.toString().padStart(12, "0")}`;

describe("chart ping persistence", () => {
  it("calculates directed price differences and elapsed time from exact endpoints", () => {
    const start = { price: 100, time: "2026-12-10T10:00:00.000Z" };
    const end = { price: 105, time: "2026-12-10T10:30:00.000Z" };
    expect(compareChartPings(start, end)).toEqual({
      priceDelta: 5,
      percentDelta: 5,
      elapsedMilliseconds: 1_800_000,
    });
    expect(compareChartPings(end, start)).toEqual({
      priceDelta: -5,
      percentDelta: -4.76190476,
      elapsedMilliseconds: -1_800_000,
    });
    expect(compareChartPings({ ...start, price: 0 }, end).percentDelta).toBeNull();
  });
  it("returns a stable external-store snapshot and preserves malformed records", async () => {
    const { storage } = memoryStorage();
    storage.setItem("corrupt", "not-json");
    const store = createChartPingStore("corrupt", () => storage, async () => true, () => id(1));
    expect(store.getSnapshot()).toBe(store.getSnapshot());
    expect(store.getSnapshot().issue).toBeTruthy();
    expect(await store.addSeries("Alfa")).toBe(false);
    expect(storage.getItem("corrupt")).toBe("not-json");
  });

  it("keeps account scopes separate, names editable, and persists time-price anchors", async () => {
    const { storage } = memoryStorage();
    let nextId = 1;
    const createId = () => id(nextId++);
    const lock = async (_name: string, action: () => void) => { action(); return true; };
    const first = createChartPingStore("stockbear.chartPings.user-a", () => storage, lock, createId);
    const second = createChartPingStore("stockbear.chartPings.user-b", () => storage, lock, createId);
    expect(await first.addSeries("Alfa")).toBe(true);
    const series = first.getSnapshot().data.series[0];
    expect(await first.renameSeries(series.id, "Açılış teyidi")).toBe(true);
    expect(await first.addPing({ seriesId: series.id, symbol: "thyao", time: "2026-12-10T10:00:00.000Z", price: 100 })).toBe(true);
    expect(first.getSnapshot().data.pings[0]).toMatchObject({ sequence: 1, symbol: "THYAO", time: "2026-12-10T10:00:00.000Z", price: 100 });
    expect(second.getSnapshot().data.pings).toEqual([]);
    expect(first.getSnapshot().data.series[0].name).toBe("Açılış teyidi");
  });

  it("allocates series sequence transactionally under concurrent additions", async () => {
    const { storage } = memoryStorage();
    let nextId = 1;
    const store = createChartPingStore("scope", () => storage,
      async (_name, action) => { action(); return true; }, () => id(nextId++));
    await store.addSeries("Alfa");
    const seriesId = store.getSnapshot().data.series[0].id;
    await Promise.all(Array.from({ length: 12 }, () => store.addPing({
      seriesId, symbol: "MGROS", time: "2026-12-10T11:00:00.000Z", price: 200,
    })));
    expect(store.getSnapshot().data.pings.map((ping) => ping.sequence).sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    await store.removePing(store.getSnapshot().data.pings.at(-1)!.id);
    await store.addPing({ seriesId, symbol: "MGROS", time: "2026-12-10T11:30:00.000Z", price: 201 });
    expect(store.getSnapshot().data.pings.at(-1)?.sequence).toBe(13);
  });

  it("fails safely if transactional locking is unavailable", async () => {
    const { storage } = memoryStorage();
    let lockingAvailable = true;
    const store = createChartPingStore("scope", () => storage,
      async (_name, action) => {
        if (!lockingAvailable) return false;
        action();
        return true;
      }, () => id(1));
    await store.addSeries("Alfa");
    const seriesId = store.getSnapshot().data.series[0].id;
    lockingAvailable = false;
    expect(await store.addPing({ seriesId, symbol: "THYAO", time: "2026-12-10T11:00:00.000Z", price: 100 })).toBe(false);
    expect(store.getSnapshot().issue).toContain("sıralaması");
    expect(store.getSnapshot().data.pings).toEqual([]);
  });
});
