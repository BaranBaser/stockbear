import { z } from "zod";
import { normalizeBistSymbol } from "./instruments";
import { compareDecimal, weightedAverageText } from "./decimal";

export const DATA_KEYS = {
  watchlist: "stockbear.watchlist",
  portfolio: "stockbear.portfolio",
  alarms: "stockbear.alarms",
  alarmHistory: "stockbear.alarmHistory",
} as const;

const symbol = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9^][A-Z0-9.^=-]{0,24}$/);
const positive = z.number().finite().positive();
const positiveDecimalText = z.string().max(32)
  .regex(/^\d+(?:\.\d{1,12})?$/)
  .refine((value) => compareDecimal(value, "0") > 0);
const position = z
  .object({ symbol, lots: positive, avgPrice: positive, avgPriceText: positiveDecimalText.optional() })
  .strict();
const alarm = z
  .object({
    id: z.string().min(1),
    symbol,
    type: z.enum(["above", "below"]),
    targetPrice: positive,
    targetPriceText: positiveDecimalText.optional(),
    active: z.boolean(),
    createdAt: z.string().datetime({ offset: true }),
  })
  .strict();
const historyEntry = alarm.omit({ active: true, createdAt: true }).extend({
  triggeredPrice: positive,
  triggeredPriceText: positiveDecimalText.optional(),
  triggeredAt: z.string().datetime({ offset: true }),
  alarmId: z.string().optional(),
  quoteAsOf: z.string().datetime({ offset: true }).optional(),
});
const alarmClaim = z.object({
  alarmId: z.string().min(1),
  quoteAsOf: z.string().datetime({ offset: true }),
  triggeredAt: z.string().datetime({ offset: true }),
}).strict();
const alarmHistoryDocument = z.object({
  version: z.literal(1),
  entries: z.array(historyEntry),
  claims: z.array(alarmClaim),
}).strict();
type AlarmHistoryDocument = z.infer<typeof alarmHistoryDocument>;
const emptyAlarmHistory: AlarmHistoryDocument = { version: 1, entries: [], claims: [] };

// Import history written before the durable claim record existed.
const alarmHistorySchema = z.union([
  alarmHistoryDocument,
  z.array(historyEntry).transform((entries): AlarmHistoryDocument => {
    const latestClaims = new Map<string, z.infer<typeof alarmClaim>>();
    for (const { alarmId, quoteAsOf, triggeredAt } of entries) {
      if (!alarmId || !quoteAsOf) continue;
      const previous = latestClaims.get(alarmId);
      if (!previous || Date.parse(quoteAsOf) > Date.parse(previous.quoteAsOf))
        latestClaims.set(alarmId, { alarmId, quoteAsOf, triggeredAt });
    }
    return { version: 1, entries, claims: [...latestClaims.values()] };
  }),
]);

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
) {
  const watchlist = createStore(
    DATA_KEYS.watchlist,
    z.array(symbol).transform((values) => [...new Set(values)]),
    [] as string[],
    ["THYAO", "ASELS", "AKBNK"],
    access,
    events,
  );
  const portfolio = createStore(
    DATA_KEYS.portfolio,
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
    DATA_KEYS.alarms,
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
  const alarmHistory = createStore<AlarmHistoryDocument>(
    DATA_KEYS.alarmHistory, alarmHistorySchema, emptyAlarmHistory, emptyAlarmHistory, access, events,
  );
  let projectedFrom: LocalDataSnapshot<AlarmHistoryDocument> | undefined;
  let projected: LocalDataSnapshot<AlarmHistoryEntry[]>;
  const projectHistory = (snapshot: LocalDataSnapshot<AlarmHistoryDocument>) =>
    ({ ...snapshot, data: snapshot.data.entries });
  const historyServerSnapshot = projectHistory(alarmHistory.getServerSnapshot());
  return {
    watchlist: {
      ...watchlist,
      toggle: (value: string) =>
        watchlist.update((previous) => {
          const code = symbol.parse(value);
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
          const avgPriceText = weightedAverageText(
            existing.avgPriceText ?? String(existing.avgPrice), existing.lots,
            next.avgPriceText ?? String(next.avgPrice), next.lots, 12,
          );
          const avgPrice = Number(avgPriceText);
          return previous.map((item) =>
            item.symbol === next.symbol
              ? { symbol: next.symbol, lots, avgPrice, avgPriceText }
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
        alarms.update((previous) => {
          const code = normalizeBistSymbol(value.symbol);
          if (!code) throw new Error("Yalnızca TRY fiyatlı BIST hisseleri için alarm eklenebilir.");
          return [...previous, alarm.parse({ ...value, symbol: code, id: newId(), createdAt: new Date().toISOString() })];
        }),
      remove: (id: string) =>
        alarms.update((previous) => previous.filter((item) => item.id !== id)),
      toggle: (id: string) =>
        alarms.update((previous) =>
          previous.map((item) =>
            item.id === id ? { ...item, active: !item.active } : item,
          ),
        ),
      check: (value: string, price: number | string) => {
        const priceText = String(price);
        try {
          if (compareDecimal(priceText, "0") <= 0) return [];
        } catch { return []; }
        return alarms
          .getSnapshot()
          .data.filter(
            (item) => item.symbol === value.toUpperCase() && item.active,
          )
          .map((item) => ({
            ...item,
            triggered:
              item.type === "above"
                ? compareDecimal(priceText, item.targetPriceText ?? item.targetPrice) >= 0
                : compareDecimal(priceText, item.targetPriceText ?? item.targetPrice) <= 0,
          }));
      },
    },
    alarmHistory: {
      ...alarmHistory,
      getSnapshot: () => {
        const snapshot = alarmHistory.getSnapshot();
        if (snapshot !== projectedFrom) {
          projectedFrom = snapshot;
          projected = projectHistory(snapshot);
        }
        return projected;
      },
      getServerSnapshot: () => historyServerSnapshot,
      claim: (
        value: Omit<AlarmHistoryEntry, "id"> & {
          alarmId: string;
          quoteAsOf: string;
        },
      ) => {
        let claimed = false;
        const saved = alarmHistory.update((previous) => {
          const id = `${value.alarmId}:${value.type}:${value.targetPrice}:${value.quoteAsOf}`;
          const last = previous.claims.find((claim) => claim.alarmId === value.alarmId);
          if (last && (Date.parse(value.quoteAsOf) <= Date.parse(last.quoteAsOf) ||
            Date.parse(value.triggeredAt) - Date.parse(last.triggeredAt) < 30 * 60 * 1000))
            return previous;
          const entry = historyEntry.parse({ ...value, id });
          const claim = alarmClaim.parse({
            alarmId: value.alarmId, quoteAsOf: value.quoteAsOf, triggeredAt: value.triggeredAt,
          });
          claimed = true;
          return { ...previous, entries: [entry, ...previous.entries].slice(0, 100),
            claims: [claim, ...previous.claims.filter((item) => item.alarmId !== claim.alarmId)] };
        });
        return saved && claimed;
      },
      add: (value: Omit<AlarmHistoryEntry, "id">) =>
        alarmHistory.update((previous) =>
          ({ ...previous, entries: [historyEntry.parse({ ...value, id: newId() }), ...previous.entries].slice(0, 100) }),
        ),
      clear: () => alarmHistory.update((previous) => ({ ...previous, entries: [] })),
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
) {
  const dataKeys = Object.values(DATA_KEYS).filter(
    (key) => storage.getItem(key) !== null,
  );
  const pingKeys = Array.from({ length: storage.length }, (_, index) => storage.key(index))
    .filter((key): key is string => key?.startsWith("stockbear.chartPings.") === true);
  const keys = [...new Set([...dataKeys, ...pingKeys])];
  keys.forEach((key) => storage.removeItem(key));
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("stockbear:data-cleared"));
  }
  return keys.length + clearAppCache(storage);
}
