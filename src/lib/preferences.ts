import { useSyncExternalStore } from "react";
import { z } from "zod";
import { createLocalDataStores, createStore, DATA_KEYS } from "./local-data";

export const PREFERENCES_KEY = "stockbear.preferences";
export const preferencesSchema = z
  .object({
    theme: z.enum(["dark", "light", "system"]),
    density: z.enum(["comfortable", "compact"]),
    fontScale: z.union([z.literal(100), z.literal(110), z.literal(120)]),
    reduceMotion: z.boolean(),
  })
  .strict();
export type Preferences = z.infer<typeof preferencesSchema>;
export const defaultPreferences: Preferences = {
  theme: "dark",
  density: "comfortable",
  fontScale: 100,
  reduceMotion: false,
};

export function createPreferencesStore(
  access: () => Pick<Storage, "getItem" | "setItem">,
  events?: (listener: (key: string | null) => void) => () => void,
) {
  return createStore(
    PREFERENCES_KEY,
    preferencesSchema,
    defaultPreferences,
    defaultPreferences,
    () => ({
      getItem: (key) => {
        const storage = access();
        const raw = storage.getItem(key);
        if (raw !== null) return raw;
        const legacyTheme = storage.getItem("theme");
        return legacyTheme === "light" || legacyTheme === "dark"
          ? JSON.stringify({ ...defaultPreferences, theme: legacyTheme })
          : null;
      },
      setItem: (key, value) => access().setItem(key, value),
    }),
    events,
  );
}

const preferences = createPreferencesStore(
  () => window.localStorage,
  (listener) => {
    const onStorage = (event: StorageEvent) => {
      if (
        event.key === PREFERENCES_KEY ||
        event.key === "theme" ||
        event.key === null
      )
        listener(PREFERENCES_KEY);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  },
);

export function usePreferences() {
  const snapshot = useSyncExternalStore(
    preferences.subscribe,
    preferences.getSnapshot,
    preferences.getServerSnapshot,
  );
  return {
    ...snapshot,
    update: (value: Partial<Preferences>) =>
      preferences.update((previous) => ({ ...previous, ...value })),
    reset: () => preferences.save(defaultPreferences),
    reload: preferences.reload,
  };
}

/** Export only app records and preferences, never authentication sessions. */
export function exportLocalRecords(storage: Pick<Storage, "getItem">) {
  const records: Record<string, unknown> = {};
  for (const key of [...Object.values(DATA_KEYS), PREFERENCES_KEY]) {
    const raw = storage.getItem(key);
    if (raw === null) continue;
    try {
      records[key] = JSON.parse(raw);
    } catch {
      records[key] = raw;
    }
  }
  return { version: 1, exportedAt: new Date().toISOString(), records };
}

export type LocalImportPlan = {
  records: Record<string, string>;
  conflicts: string[];
  invalid: string[];
  current: Record<string, string | null>;
};

/** Validate a backup without writing to user storage and surface overwrite conflicts. */
export function previewLocalImport(
  content: string,
  storage: Pick<Storage, "getItem">,
): LocalImportPlan {
  const invalid: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return { records: {}, conflicts: [], invalid: ["Dosya JSON olarak okunamadı."], current: {} };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) ||
    (parsed as { version?: unknown }).version !== 1 ||
    !((parsed as { records?: unknown }).records) ||
    typeof (parsed as { records?: unknown }).records !== "object" ||
    Array.isArray((parsed as { records?: unknown }).records)) {
    return { records: {}, conflicts: [], invalid: ["Yedek biçimi veya sürümü desteklenmiyor."], current: {} };
  }
  const inputRecords = (parsed as { records: Record<string, unknown> }).records;
  const allowed = new Set([...Object.values(DATA_KEYS), PREFERENCES_KEY]);
  const records: Record<string, string> = {};
  for (const [key, value] of Object.entries(inputRecords)) {
    if (!allowed.has(key)) {
      invalid.push(`Desteklenmeyen kayıt: ${key}`);
      continue;
    }
    records[key] = typeof value === "string" ? value : JSON.stringify(value);
  }

  const staged = new Map(Object.entries(records));
  const access = () => ({
    getItem: (key: string) => staged.get(key) ?? null,
    setItem: (key: string, value: string) => { staged.set(key, value); },
  });
  const stores = createLocalDataStores(access);
  for (const [key, store] of [
    [DATA_KEYS.watchlist, stores.watchlist],
    [DATA_KEYS.portfolio, stores.portfolio],
    [DATA_KEYS.alarms, stores.alarms],
    [DATA_KEYS.alarmHistory, stores.alarmHistory],
  ] as const) {
    if (key in records && store.getSnapshot().issue) invalid.push(`Geçersiz kayıt: ${key}`);
  }
  if (PREFERENCES_KEY in records) {
    try { preferencesSchema.parse(JSON.parse(records[PREFERENCES_KEY])); }
    catch { invalid.push(`Geçersiz tercih kaydı: ${PREFERENCES_KEY}`); }
  }
  const conflicts = Object.keys(records).filter(
    (key) => storage.getItem(key) !== null && storage.getItem(key) !== records[key],
  );
  const current = Object.fromEntries(Object.keys(records).map((key) => [key, storage.getItem(key)]));
  return { records, conflicts, invalid, current };
}

/** Apply only a validated plan; restore every previous raw value on write failure. */
export function restoreLocalImport(
  plan: LocalImportPlan,
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem">,
) {
  const checked = previewLocalImport(JSON.stringify({ version: 1, records: plan.records }), storage);
  if (plan.invalid.length || checked.invalid.length)
    throw new Error("Yedek doğrulamasından geçmedi.");
  if (Object.entries(plan.current).some(([key, value]) => storage.getItem(key) !== value))
    throw new Error("Önizlemeden sonra yerel kayıtlar değişti; yedeği yeniden önizle.");
  const before = new Map(Object.keys(checked.records).map((key) => [key, storage.getItem(key)]));
  try {
    for (const [key, value] of Object.entries(checked.records)) storage.setItem(key, value);
  } catch (error) {
    for (const [key, value] of before) {
      try {
        if (value === null) storage.removeItem(key);
        else storage.setItem(key, value);
      } catch { /* keep attempting best-effort rollback for remaining records */ }
    }
    throw error;
  }
}
