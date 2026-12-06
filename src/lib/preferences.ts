import { useSyncExternalStore } from "react";
import { z } from "zod";
import { createStore, DATA_KEYS, scopedDataKey, type LocalDataGroup, type LocalDataScope } from "./local-data";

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
export function exportLocalRecords(storage: Pick<Storage, "getItem">, scope?: LocalDataScope) {
  const records: Record<string, unknown> = {};
  const groups = Object.keys(DATA_KEYS) as LocalDataGroup[];
  const entries: [string, string][] = groups.map((group) => [
    DATA_KEYS[group], scope ? scopedDataKey(group, scope) : DATA_KEYS[group],
  ]);
  entries.push([PREFERENCES_KEY, PREFERENCES_KEY]);
  for (const [key, source] of entries) {
    const raw = storage.getItem(source);
    if (raw === null) continue;
    try {
      records[key] = JSON.parse(raw);
    } catch {
      records[key] = raw;
    }
  }
  return { version: 1, exportedAt: new Date().toISOString(), records };
}
