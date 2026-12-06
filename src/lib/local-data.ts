import { z } from "zod";
import { normalizeBistSymbol } from "./instruments";

export const DATA_KEYS = {
  watchlist: "stockbear.watchlist",
  portfolio: "stockbear.portfolio",
  alarms: "stockbear.alarms",
  alarmHistory: "stockbear.alarmHistory",
} as const;

export type LocalDataGroup = keyof typeof DATA_KEYS;
export type LocalDataScope = "guest" | `user.${string}`;

export const accountDataScope = (userId: string | undefined): LocalDataScope =>
  userId ? `user.${encodeURIComponent(userId).replaceAll(".", "%2E")}` : "guest";

export const scopedDataKey = (group: LocalDataGroup, scope: LocalDataScope) =>
  `stockbear.${scope}.${group}`;

const symbol = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9^][A-Z0-9.^=-]{0,24}$/);
const watchKey = z.union([
  symbol,
  z.string().max(160).regex(/^[a-z][a-z_]*:[a-zA-Z0-9._:/^=-]+$/),
]);
const positive = z.number().finite().positive();
const position = z
  .object({ symbol, lots: positive, avgPrice: positive })
  .strict();
const alarm = z
  .object({
    id: z.string().min(1),
    symbol,
    type: z.enum(["above", "below"]),
    targetPrice: positive,
    active: z.boolean(),
    createdAt: z.string().datetime({ offset: true }),
  })
  .strict();
const historyEntry = alarm.omit({ active: true, createdAt: true }).extend({
  triggeredPrice: positive,
  triggeredAt: z.string().datetime({ offset: true }),
  alarmId: z.string().optional(),
  quoteAsOf: z.string().datetime({ offset: true }).optional(),
});
export type Position = z.infer<typeof position>;
export type Alarm = z.infer<typeof alarm>;
export type AlarmHistoryEntry = z.infer<typeof historyEntry>;
export type LocalDataIssue = {
  kind: "invalid" | "unavailable" | "write" | "input";
  message: string;
};
export type LocalDataSnapshot<T> = {
  data: T;
  ready: boolean;
  issue: LocalDataIssue | null;
};
type StorageAccess = () => Pick<Storage, "getItem" | "setItem">;
type StorageEvents = (listener: (key: string | null) => void) => () => void;

export function createStore<T>(
  key: string,
  schema: z.ZodType<T>,
  empty: T,
  defaults: T,
  access: StorageAccess,
  events?: StorageEvents,
) {
  const serverSnapshot: LocalDataSnapshot<T> = {
    data: empty,
    ready: false,
    issue: null,
  };
  let snapshot = serverSnapshot;
  let valueJson = JSON.stringify(empty);
  const listeners = new Set<() => void>();
  let stopListening: (() => void) | undefined;
  const emit = () => listeners.forEach((listener) => listener());
  const setSnapshot = (data: T, issue: LocalDataIssue | null) => {
    const json = JSON.stringify(data);
    if (
      snapshot.ready &&
      json === valueJson &&
      snapshot.issue?.kind === issue?.kind &&
      snapshot.issue?.message === issue?.message
    )
      return;
    snapshot = {
      data: json === valueJson ? snapshot.data : data,
      ready: true,
      issue,
    };
    valueJson = json;
  };
  const read = () => {
    let raw: string | null;
    try {
      raw = access().getItem(key);
    } catch {
      setSnapshot(snapshot.data, {
        kind: "unavailable",
        message:
          "Tarayıcı depolamasına erişilemiyor. Kayıtlar değiştirilemedi.",
      });
      return false;
    }
    try {
      const data = raw === null ? defaults : schema.parse(JSON.parse(raw));
      setSnapshot(data, null);
      return true;
    } catch {
      setSnapshot(snapshot.data, {
        kind: "invalid",
        message:
          "Kaydedilmiş veriler okunamadı. Mevcut kayıtlar korunuyor; değişiklik yapmadan önce yedek indirin.",
      });
      return false;
    }
  };
  const reload = () => {
    read();
    emit();
  };
  const update = (change: (previous: T) => unknown) => {
    // Read the latest persisted value, not a captured React render's state.
    if (!read()) {
      emit();
      return false;
    }
    let next: T;
    try {
      next = schema.parse(change(snapshot.data));
    } catch {
      setSnapshot(snapshot.data, {
        kind: "input",
        message:
          "Hisse kodunu ve değerleri kontrol edin. Adet ve fiyat sıfırdan büyük olmalıdır.",
      });
      emit();
      return false;
    }
    try {
      access().setItem(key, JSON.stringify(next));
    } catch {
      setSnapshot(snapshot.data, {
        kind: "write",
        message:
          "Değişiklik kaydedilemedi. Tarayıcı depolaması dolu veya kapalı olabilir; son kaydedilmiş veriler gösteriliyor.",
      });
      emit();
      return false;
    }
    setSnapshot(next, null);
    emit();
    return true;
  };
  return {
    key,
    update,
    reload,
    save: (value: T) => update(() => value),
    copyLegacy: (legacyKey: string) => {
      // Check before parsing and again at write time via a fresh read. Never
      // merge into a collection with a persisted value.
      try {
        const storage = access();
        const raw = storage.getItem(legacyKey);
        if (legacyKey === key || raw === null || storage.getItem(key) !== null) return false;
        const next = schema.parse(JSON.parse(raw));
        if (storage.getItem(key) !== null) return false;
        storage.setItem(key, JSON.stringify(next));
        reload();
        return true;
      } catch {
        return false;
      }
    },
    getSnapshot: () => {
      if (!snapshot.ready) read();
      return snapshot;
    },
    getServerSnapshot: () => serverSnapshot,
    readBackup: () => {
      try {
        return access().getItem(key);
      } catch {
        setSnapshot(snapshot.data, {
          kind: "unavailable",
          message: "Yedek için tarayıcı depolamasına erişilemiyor.",
        });
        emit();
        return null;
      }
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      if (listeners.size === 1) {
        read();
        stopListening = events?.((changedKey) => {
          if (changedKey === null || changedKey === key) reload();
        });
      }
      return () => {
        listeners.delete(listener);
        if (!listeners.size) {
          stopListening?.();
          stopListening = undefined;
        }
      };
    },
  };
}

let idSequence = 0;
const newId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now().toString(36)}-${++idSequence}-${Math.random().toString(36).slice(2)}`;

export function createLocalDataStores(
  access: StorageAccess,
  events?: StorageEvents,
  scope?: LocalDataScope,
) {
  const key = (group: LocalDataGroup) => scope ? scopedDataKey(group, scope) : DATA_KEYS[group];
  const watchlist = createStore(
    key("watchlist"),
    z.array(watchKey).transform((values) => [...new Set(values)]),
    [] as string[],
    ["THYAO", "ASELS", "AKBNK"],
    access,
    events,
  );
  const portfolio = createStore(
    key("portfolio"),
    z
      .array(position)
      .refine(
        (items) =>
          new Set(items.map((item) => item.symbol)).size === items.length,
      ),
    [] as Position[],
    [],
    access,
    events,
  );
  const alarms = createStore(
    key("alarms"),
    z
      .array(alarm)
      .refine(
        (items) => new Set(items.map((item) => item.id)).size === items.length,
      ),
    [] as Alarm[],
    [],
    access,
    events,
  );
  const alarmHistory = createStore(
    key("alarmHistory"),
    z.array(historyEntry),
    [] as AlarmHistoryEntry[],
    [],
    access,
    events,
  );
  return {
    watchlist: {
      ...watchlist,
      toggle: (value: string) =>
        watchlist.update((previous) => {
          const code = watchKey.parse(value);
          return previous.includes(code)
            ? previous.filter((item) => item !== code)
            : [...previous, code];
        }),
    },
    portfolio: {
      ...portfolio,
      add: (value: Position) =>
        portfolio.update((previous) => {
          const next = position.parse(value);
          const code = normalizeBistSymbol(next.symbol);
          if (!code)
            throw new Error("Yalnızca TRY fiyatlı BIST hisseleri eklenebilir.");
          next.symbol = code;
          const existing = previous.find((item) => item.symbol === next.symbol);
          if (!existing) return [...previous, next];
          const lots = existing.lots + next.lots;
          const avgPrice =
            existing.avgPrice +
            (next.avgPrice - existing.avgPrice) * (next.lots / lots);
          return previous.map((item) =>
            item.symbol === next.symbol
              ? { symbol: next.symbol, lots, avgPrice }
              : item,
          );
        }),
      remove: (value: string) =>
        portfolio.update((previous) =>
          previous.filter((item) => item.symbol !== symbol.parse(value)),
        ),
    },
    alarms: {
      ...alarms,
      add: (value: Omit<Alarm, "id" | "createdAt">) =>
        alarms.update((previous) => [
          ...previous,
          alarm.parse({
            ...value,
            id: newId(),
            createdAt: new Date().toISOString(),
          }),
        ]),
      remove: (id: string) =>
        alarms.update((previous) => previous.filter((item) => item.id !== id)),
      toggle: (id: string) =>
        alarms.update((previous) =>
          previous.map((item) =>
            item.id === id ? { ...item, active: !item.active } : item,
          ),
        ),
      check: (value: string, price: number) => {
        if (!Number.isFinite(price) || price <= 0) return [];
        return alarms
          .getSnapshot()
          .data.filter(
            (item) => item.symbol === value.toUpperCase() && item.active,
          )
          .map((item) => ({
            ...item,
            triggered:
              item.type === "above"
                ? price >= item.targetPrice
                : price <= item.targetPrice,
          }));
      },
    },
    alarmHistory: {
      ...alarmHistory,
      claim: (
        value: Omit<AlarmHistoryEntry, "id"> & {
          alarmId: string;
          quoteAsOf: string;
        },
      ) => {
        let claimed = false;
        const saved = alarmHistory.update((previous) => {
          const id = `${value.alarmId}:${value.type}:${value.targetPrice}:${value.quoteAsOf}`;
          if (
            previous.some(
              (entry) =>
                entry.id === id ||
                (entry.alarmId === value.alarmId &&
                  Date.parse(value.triggeredAt) -
                    Date.parse(entry.triggeredAt) <
                    30 * 60 * 1000),
            )
          )
            return previous;
          const entry = historyEntry.parse({ ...value, id });
          claimed = true;
          return [entry, ...previous].slice(0, 100);
        });
        return saved && claimed;
      },
      add: (value: Omit<AlarmHistoryEntry, "id">) =>
        alarmHistory.update((previous) =>
          [historyEntry.parse({ ...value, id: newId() }), ...previous].slice(
            0,
            100,
          ),
        ),
      clear: () => alarmHistory.save([]),
    },
  };
}

export function clearAppCache(
  storage: Pick<Storage, "length" | "key" | "removeItem">,
) {
  const keys = Array.from({ length: storage.length }, (_, i) =>
    storage.key(i),
  ).filter(
    (key): key is string => key?.startsWith("stockbear.cache.") === true,
  );
  keys.forEach((key) => storage.removeItem(key));
  return keys.length;
}

export function clearAppData(
  storage: Pick<Storage, "length" | "key" | "getItem" | "removeItem">,
  scope?: LocalDataScope,
) {
  const groups = Object.keys(DATA_KEYS) as LocalDataGroup[];
  const keys = groups.map((group) => scope ? scopedDataKey(group, scope) : DATA_KEYS[group]).filter(
    (key) => storage.getItem(key) !== null,
  );
  keys.forEach((key) => storage.removeItem(key));
  return keys.length + (scope ? 0 : clearAppCache(storage));
}
