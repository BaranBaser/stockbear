import { describe, expect, it, vi } from "vitest";
import {
  createLocalDataStores,
  clearAppCache,
  clearAppData,
  DATA_KEYS,
} from "../local-data";

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    get length() {
      return values.size;
    },
    key: (i: number) => [...values.keys()][i] ?? null,
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      values.delete(key);
    }),
    clear: vi.fn(() => values.clear()),
  };
}
const historyEntry = {
  symbol: "THYAO",
  type: "above" as const,
  targetPrice: 100,
  triggeredPrice: 105,
  triggeredAt: "2026-11-13T07:00:00.000Z",
};

describe("local user data", () => {
  it("keeps the existing plain-array storage format and normalizes symbols", () => {
    const storage = memoryStorage({
      [DATA_KEYS.watchlist]: '["thyao","ASELS"]',
    });
    const stores = createLocalDataStores(() => storage);
    expect(stores.watchlist.getSnapshot().data).toEqual(["THYAO", "ASELS"]);
    expect(stores.watchlist.toggle(" akbnk ")).toBe(true);
    expect(JSON.parse(storage.getItem(DATA_KEYS.watchlist)!)).toEqual([
      "THYAO",
      "ASELS",
      "AKBNK",
    ]);
  });

  it("retains both changes when the same callback is called twice before React renders", () => {
    const storage = memoryStorage({ [DATA_KEYS.watchlist]: "[]" });
    const stores = createLocalDataStores(() => storage);
    const toggle = stores.watchlist.toggle;
    toggle("THYAO");
    toggle("ASELS");
    expect(stores.watchlist.getSnapshot().data).toEqual(["THYAO", "ASELS"]);
    stores.portfolio.add({ symbol: "thyao", lots: 10, avgPrice: 100 });
    stores.portfolio.add({ symbol: "THYAO", lots: 30, avgPrice: 120 });
    expect(stores.portfolio.getSnapshot().data).toEqual([
      { symbol: "THYAO", lots: 40, avgPrice: 115, avgPriceText: "115.000000000000" },
    ]);
  });

  it("preserves precise average-cost input through a weighted position merge", () => {
    const storage = memoryStorage();
    const store = createLocalDataStores(() => storage).portfolio;
    store.add({ symbol: "THYAO", lots: 1, avgPrice: 100, avgPriceText: "100.000000000001" });
    store.add({ symbol: "THYAO", lots: 1, avgPrice: 100, avgPriceText: "100.000000000003" });
    expect(store.getSnapshot().data).toEqual([
      { symbol: "THYAO", lots: 2, avgPrice: 100.000000000002, avgPriceText: "100.000000000002" },
    ]);
  });

  it("keeps simultaneous alarm history entries and generates unique IDs", () => {
    const storage = memoryStorage();
    const stable = createLocalDataStores(() => storage);
    stable.alarmHistory.add(historyEntry);
    stable.alarmHistory.add({ ...historyEntry, symbol: "ASELS" });
    const entries = stable.alarmHistory.getSnapshot().data;
    expect(entries).toHaveLength(2);
    expect(new Set(entries.map((entry) => entry.id)).size).toBe(2);
    expect(stable.alarmHistory.getServerSnapshot().data).toEqual([]);
  });

  it.each(["not-json", "{}", '[{"symbol":"THYAO","lots":-1,"avgPrice":100}]'])(
    "does not overwrite unreadable portfolio records: %s",
    (raw) => {
      const storage = memoryStorage({ [DATA_KEYS.portfolio]: raw });
      const store = createLocalDataStores(() => storage).portfolio;
      expect(store.getSnapshot().data).toEqual([]);
      expect(store.getSnapshot().issue?.kind).toBe("invalid");
      expect(store.add({ symbol: "ASELS", lots: 1, avgPrice: 100 })).toBe(
        false,
      );
      expect(storage.getItem(DATA_KEYS.portfolio)).toBe(raw);
      expect(store.readBackup()).toBe(raw);
      expect(storage.setItem).not.toHaveBeenCalled();
    },
  );

  it("does not claim a save succeeded when quota is exceeded", () => {
    const storage = memoryStorage({ [DATA_KEYS.watchlist]: '["THYAO"]' });
    const store = createLocalDataStores(() => storage).watchlist;
    store.getSnapshot();
    storage.setItem.mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    expect(store.toggle("ASELS")).toBe(false);
    expect(store.getSnapshot().data).toEqual(["THYAO"]);
    expect(store.getSnapshot().issue?.kind).toBe("write");
    expect(storage.getItem(DATA_KEYS.watchlist)).toBe('["THYAO"]');
  });

  it("handles blocked storage and keeps SSR snapshots free of browser reads", () => {
    const getStorage = vi.fn(() => {
      throw new Error("SecurityError");
    });
    const store = createLocalDataStores(getStorage).portfolio;
    expect(store.getServerSnapshot().data).toEqual([]);
    expect(getStorage).not.toHaveBeenCalled();
    expect(store.getSnapshot().issue?.kind).toBe("unavailable");
    expect(store.add({ symbol: "THYAO", lots: 1, avgPrice: 100 })).toBe(false);
  });

  it("rejects invalid user input without changing saved data", () => {
    const storage = memoryStorage();
    const { portfolio, alarms } = createLocalDataStores(() => storage);
    for (const lots of [0, -1, NaN, Infinity])
      expect(portfolio.add({ symbol: "THYAO", lots, avgPrice: 100 })).toBe(
        false,
      );
    expect(portfolio.add({ symbol: "../", lots: 1, avgPrice: 100 })).toBe(
      false,
    );
    expect(
      alarms.add({
        symbol: "THYAO",
        type: "above",
        targetPrice: -10,
        active: true,
      }),
    ).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("protects unknown fields in saved data instead of silently stripping and overwriting them", () => {
    const raw =
      '[{"symbol":"THYAO","lots":10,"avgPrice":100,"note":"keep this"}]';
    const storage = memoryStorage({ [DATA_KEYS.portfolio]: raw });
    const portfolio = createLocalDataStores(() => storage).portfolio;
    expect(portfolio.add({ symbol: "ASELS", lots: 1, avgPrice: 100 })).toBe(
      false,
    );
    expect(portfolio.getSnapshot().issue?.kind).toBe("invalid");
    expect(storage.getItem(DATA_KEYS.portfolio)).toBe(raw);
  });

  it("recovers after the persisted record is corrected and rejects duplicate portfolio entries", () => {
    const storage = memoryStorage({ [DATA_KEYS.portfolio]: "{}" });
    const portfolio = createLocalDataStores(() => storage).portfolio;
    expect(portfolio.getSnapshot().issue?.kind).toBe("invalid");
    storage.setItem(DATA_KEYS.portfolio, "[]");
    portfolio.reload();
    expect(portfolio.getSnapshot().issue).toBeNull();
    expect(portfolio.add({ symbol: "THYAO", lots: 1, avgPrice: 100 })).toBe(
      true,
    );
    expect(
      portfolio.save([
        { symbol: "THYAO", lots: 1, avgPrice: 100 },
        { symbol: "THYAO", lots: 1, avgPrice: 100 },
      ]),
    ).toBe(false);
    expect(portfolio.getSnapshot().data).toHaveLength(1);
  });

  it("does not trigger an alarm from invalid or unavailable price data", () => {
    const storage = memoryStorage();
    const alarms = createLocalDataStores(() => storage).alarms;
    alarms.add({
      symbol: "THYAO",
      type: "below",
      targetPrice: 100,
      active: true,
    });
    for (const price of [0, -1, NaN, Infinity])
      expect(alarms.check("THYAO", price)).toEqual([]);
    expect(alarms.check("thyao", 90)[0].triggered).toBe(true);
    alarms.toggle(alarms.getSnapshot().data[0].id);
    expect(alarms.check("THYAO", 90)).toEqual([]);
  });

  it("keeps high-precision alarm thresholds through local evaluation", () => {
    const alarms = createLocalDataStores(() => memoryStorage()).alarms;
    alarms.add({
      symbol: "THYAO", type: "above", targetPrice: 100,
      targetPriceText: "100.000000000001", active: true,
    });
    expect(alarms.check("THYAO", "100.000000000000")[0].triggered).toBe(false);
    expect(alarms.check("THYAO", "100.000000000001")[0].triggered).toBe(true);
  });

  it("notifies every consumer and reloads changes from another tab", () => {
    const storage = memoryStorage({ [DATA_KEYS.watchlist]: "[]" });
    let onStorage: ((key: string | null) => void) | undefined;
    const unbind = vi.fn();
    const store = createLocalDataStores(
      () => storage,
      (listener) => {
        onStorage = listener;
        return unbind;
      },
    ).watchlist;
    const first = vi.fn(),
      second = vi.fn();
    const stopFirst = store.subscribe(first),
      stopSecond = store.subscribe(second);
    store.toggle("THYAO");
    expect(first).toHaveBeenCalled();
    expect(second).toHaveBeenCalled();
    storage.setItem(DATA_KEYS.watchlist, '["ASELS"]');
    onStorage!(DATA_KEYS.watchlist);
    expect(store.getSnapshot().data).toEqual(["ASELS"]);
    storage.setItem(DATA_KEYS.watchlist, '["ASELS","GARAN"]');
    store.toggle("THYAO");
    expect(store.getSnapshot().data).toEqual(["ASELS", "GARAN", "THYAO"]);
    stopFirst();
    stopSecond();
    expect(unbind).toHaveBeenCalledTimes(1);
  });

  it("keeps a stable snapshot until data or error actually changes", () => {
    const store = createLocalDataStores(() => memoryStorage()).portfolio;
    const before = store.getSnapshot();
    expect(store.getSnapshot()).toBe(before);
    store.reload();
    expect(store.getSnapshot()).toBe(before);
  });

  it("caps history at 100 entries without losing the latest event", () => {
    const storage = memoryStorage();
    const store = createLocalDataStores(() => storage).alarmHistory;
    for (let i = 0; i < 105; i++)
      store.add({ ...historyEntry, triggeredPrice: 200 + i });
    expect(store.getSnapshot().data).toHaveLength(100);
    expect(store.getSnapshot().data[0].triggeredPrice).toBe(304);
  });

  it("clears only cache keys and never treats portfolio or other applications as cache", () => {
    const storage = memoryStorage({
      [DATA_KEYS.portfolio]: "[]",
      [DATA_KEYS.watchlist]: '["THYAO"]',
      "stockbear.chartPings.guest": '{"series":[],"pings":[]}',
      [DATA_KEYS.alarms]: "[]",
      [DATA_KEYS.alarmHistory]: "[]",
      "stockbear.profile": "profile",
      "stockbear.cache.prices": "cached",
      "another-app": "keep",
    });
    expect(clearAppCache(storage)).toBe(1);
    expect(storage.getItem(DATA_KEYS.watchlist)).toBe('["THYAO"]');
    expect(storage.getItem("stockbear.profile")).toBe("profile");
    expect(storage.getItem("another-app")).toBe("keep");
    clearAppData(storage);
    expect(storage.getItem(DATA_KEYS.watchlist)).toBeNull();
    expect(storage.getItem("stockbear.chartPings.guest")).toBeNull();
    expect(storage.getItem("stockbear.profile")).toBe("profile");
    expect(storage.getItem("another-app")).toBe("keep");
    expect(storage.clear).not.toHaveBeenCalled();
  });
});
