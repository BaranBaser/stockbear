import { describe, expect, it } from "vitest";
import {
  createPreferencesStore,
  defaultPreferences,
  exportLocalRecords,
  PREFERENCES_KEY,
} from "../preferences";
import { DATA_KEYS } from "../local-data";

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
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
});
