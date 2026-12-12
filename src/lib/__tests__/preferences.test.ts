import { describe, expect, it } from "vitest";
import {
  createPreferencesStore,
  defaultPreferences,
  exportLocalRecords,
  previewLocalImport,
  PREFERENCES_KEY,
  restoreLocalImport,
} from "../preferences";
import { DATA_KEYS } from "../local-data";

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => { data.delete(key); },
  };
}
describe("functional preferences", () => {
  it("preserves the legacy theme, persists changes and survives a fresh store", () => {
    const storage = memory();
    storage.setItem("theme", "light");
    const store = createPreferencesStore(() => storage);
    expect(store.getSnapshot().data.theme).toBe("light");
    expect(
      store.update((previous) => ({
        ...previous,
        fontScale: 120,
        density: "compact",
      })),
    ).toBe(true);
    expect(createPreferencesStore(() => storage).getSnapshot().data).toEqual({
      ...defaultPreferences,
      theme: "light",
      fontScale: 120,
      density: "compact",
    });
  });
  it("rejects invalid preferences and preserves corrupt raw records", () => {
    const storage = memory();
    const store = createPreferencesStore(() => storage);
    expect(store.update((previous) => ({ ...previous, fontScale: 999 }))).toBe(
      false,
    );
    expect(storage.getItem(PREFERENCES_KEY)).toBeNull();
    storage.setItem(PREFERENCES_KEY, "broken");
    expect(store.save(defaultPreferences)).toBe(false);
    expect(storage.getItem(PREFERENCES_KEY)).toBe("broken");
    expect(store.getSnapshot().issue?.kind).toBe("invalid");
  });
  it("backs up app records including corrupt data, while excluding auth tokens and unrelated apps", () => {
    const storage = memory();
    storage.setItem(DATA_KEYS.portfolio, "broken");
    storage.setItem(DATA_KEYS.watchlist, '["THYAO"]');
    storage.setItem("stockbear.auth", '{"access_token":"private"}');
    storage.setItem("stockbear.recovery", "1");
    storage.setItem("other-app", "private");
    storage.setItem(PREFERENCES_KEY, JSON.stringify(defaultPreferences));
    const backup = exportLocalRecords(storage);
    expect(backup.version).toBe(1);
    expect(backup.records[DATA_KEYS.portfolio]).toBe("broken");
    expect(backup.records[DATA_KEYS.watchlist]).toEqual(["THYAO"]);
    expect(JSON.stringify(backup)).not.toContain("private");
    expect(Object.keys(backup.records)).toHaveLength(3);
  });

  it("previews and validates a versioned backup without changing local records", () => {
    const storage = memory();
    storage.setItem(DATA_KEYS.watchlist, '["THYAO"]');
    const content = JSON.stringify({
      version: 1,
      exportedAt: "2026-12-01T00:00:00.000Z",
      records: { [DATA_KEYS.watchlist]: ["ASELS"], [PREFERENCES_KEY]: defaultPreferences },
    });
    const plan = previewLocalImport(content, storage);
    expect(plan.invalid).toEqual([]);
    expect(plan.conflicts).toEqual([DATA_KEYS.watchlist]);
    expect(storage.getItem(DATA_KEYS.watchlist)).toBe('["THYAO"]');
    storage.setItem(DATA_KEYS.watchlist, '["MGROS"]');
    expect(() => restoreLocalImport(plan, storage)).toThrow(/yeniden önizle/);
    storage.setItem(DATA_KEYS.watchlist, '["THYAO"]');

    const invalid = previewLocalImport(JSON.stringify({ version: 1, records: {
      [DATA_KEYS.portfolio]: [{ symbol: "THYAO", lots: -1, avgPrice: 100 }],
      "stockbear.auth": { access_token: "secret" },
    } }), storage);
    expect(invalid.invalid).toEqual(expect.arrayContaining([
      `Geçersiz kayıt: ${DATA_KEYS.portfolio}`,
      "Desteklenmeyen kayıt: stockbear.auth",
    ]));
    expect(storage.getItem(DATA_KEYS.watchlist)).toBe('["THYAO"]');
  });

  it("restores validated records and rolls back earlier writes if storage rejects a write", () => {
    const storage = memory();
    storage.setItem(DATA_KEYS.watchlist, '["THYAO"]');
    const plan = previewLocalImport(JSON.stringify({ version: 1, records: {
      [DATA_KEYS.watchlist]: ["ASELS"],
      [DATA_KEYS.portfolio]: [{ symbol: "MGROS", lots: 2, avgPrice: 500 }],
    } }), storage);
    restoreLocalImport(plan, storage);
    expect(storage.getItem(DATA_KEYS.watchlist)).toBe('["ASELS"]');
    expect(storage.getItem(DATA_KEYS.portfolio)).toContain("MGROS");

    storage.setItem(DATA_KEYS.watchlist, '["THYAO"]');
    const failing = {
      getItem: storage.getItem,
      removeItem: storage.removeItem,
      setItem: (key: string, value: string) => {
        if (key === DATA_KEYS.portfolio) throw new Error("quota");
        storage.setItem(key, value);
      },
    };
    expect(() => restoreLocalImport(plan, failing)).toThrow();
    expect(storage.getItem(DATA_KEYS.watchlist)).toBe('["THYAO"]');
  });
});
