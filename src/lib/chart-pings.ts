import { useSyncExternalStore } from "react";
import { z } from "zod";
import { percentChange, subtractDecimal } from "./decimal";

const seriesSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(32),
  nextSequence: z.number().int().positive().default(1),
}).strict();
const pingSchema = z.object({
  id: z.string().uuid(),
  seriesId: z.string().uuid(),
  sequence: z.number().int().positive(),
  symbol: z.string().trim().toUpperCase().regex(/^[A-Z0-9^][A-Z0-9.^=-]{0,24}$/),
  time: z.string().datetime({ offset: true }),
  price: z.number().finite().positive(),
  label: z.string().trim().max(64).optional(),
  note: z.string().trim().max(240).optional(),
  side: z.enum(["buy", "sell"]).optional(),
  nextPingId: z.string().uuid().optional(),
  createdAt: z.string().datetime({ offset: true }),
}).strict();
export const drawingTools = { trend: "Trend", horizontal: "Yatay", vertical: "Dikey", rectangle: "Dikdörtgen" } as const;
export type DrawingTool = keyof typeof drawingTools;
const anchorSchema = pingSchema.pick({ time: true, price: true }).extend({ pingId: z.string().uuid().optional() });
export type DrawingAnchor = z.infer<typeof anchorSchema>;
const drawingSchema = z.object({
  id: z.string().uuid(),
  symbol: pingSchema.shape.symbol,
  tool: z.enum(["trend", "horizontal", "vertical", "rectangle"]),
  name: z.string().trim().min(1).max(64),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  anchors: z.array(anchorSchema).min(1).max(2),
}).strict().refine(({ tool, anchors }) =>
  tool === "trend" || tool === "rectangle"
    ? anchors.length === 2 && Date.parse(anchors[0].time) !== Date.parse(anchors[1].time)
    : anchors.length === 1,
);
export type ChartDrawing = z.infer<typeof drawingSchema>;

const documentSchema = z.object({
  series: z.array(seriesSchema),
  pings: z.array(pingSchema),
  drawings: z.array(drawingSchema).default([]),
}).strict().refine((value) =>
  new Set(value.series.map((series) => series.id)).size === value.series.length &&
  new Set(value.drawings.map((item) => item.id)).size === value.drawings.length &&
  new Set(value.pings.map((ping) => ping.id)).size === value.pings.length &&
  value.pings.every((ping) => value.series.some((series) => series.id === ping.seriesId)) &&
  value.pings.every((ping) => value.pings.filter((candidate) => candidate.seriesId === ping.seriesId && candidate.sequence === ping.sequence).length === 1) &&
  value.pings.every((ping) => !ping.nextPingId || value.pings.some((candidate) =>
    candidate.id === ping.nextPingId && candidate.id !== ping.id &&
    candidate.seriesId === ping.seriesId && candidate.symbol === ping.symbol && candidate.sequence > ping.sequence,
  )),
);

export type ChartPing = z.infer<typeof pingSchema>;
export type ChartPingSeries = z.infer<typeof seriesSchema>;
export type ChartPingDocument = z.infer<typeof documentSchema>;
type ChartPingSnapshot = { data: ChartPingDocument; ready: boolean; issue: string | null };
type StorageAccess = () => Pick<Storage, "getItem" | "setItem">;
type ExclusiveLock = (name: string, action: () => void) => Promise<boolean>;

const emptyDocument: ChartPingDocument = { series: [], pings: [], drawings: [] };
const serverSnapshot: ChartPingSnapshot = { data: emptyDocument, ready: false, issue: null };

export function compareChartPings(
  start: Pick<ChartPing, "price" | "time">,
  end: Pick<ChartPing, "price" | "time">,
) {
  return {
    priceDelta: subtractDecimal(end.price, start.price),
    percentDelta: percentChange(start.price, end.price),
    elapsedMilliseconds: Date.parse(end.time) - Date.parse(start.time),
  };
}

export function getChartPingSuccessor(pings: readonly ChartPing[], ping: ChartPing) {
  if (ping.nextPingId) return pings.find((candidate) => candidate.id === ping.nextPingId);
  return pings.filter((candidate) => candidate.seriesId === ping.seriesId && candidate.symbol === ping.symbol && candidate.sequence > ping.sequence)
    .sort((a, b) => a.sequence - b.sequence)[0];
}

export function createChartPingStore(
  key: string,
  access: StorageAccess,
  lock: ExclusiveLock,
  createId: () => string,
  now: () => string = () => new Date().toISOString(),
) {
  let data = emptyDocument;
  let ready = false;
  let issue: string | null = null;
  const listeners = new Set<() => void>();
  let snapshot: ChartPingSnapshot = { data, ready, issue };
  const emit = () => {
    snapshot = { data, ready, issue };
    listeners.forEach((listener) => listener());
  };

  const read = () => {
    try {
      const value = access().getItem(key);
      data = value === null ? emptyDocument : documentSchema.parse(JSON.parse(value));
      ready = true;
      issue = null;
    } catch {
      ready = true;
      issue = "Ping kayıtları okunamadı. Mevcut veri korunuyor.";
    }
    snapshot = { data, ready, issue };
  };

  const write = (next: ChartPingDocument) => {
    try {
      const validated = documentSchema.parse(next);
      access().setItem(key, JSON.stringify(validated));
      data = validated;
      ready = true;
      issue = null;
      emit();
      return true;
    } catch {
      issue = "Ping kaydedilemedi. Yerel depolama kullanılamıyor.";
      emit();
      return false;
    }
  };

  const updateLocked = async (change: (current: ChartPingDocument) => ChartPingDocument) => {
    let saved = false;
    try {
      const locked = await lock(key, () => {
        read();
        if (!issue) saved = write(change(data));
      });
      if (!locked) issue = "Bu tarayıcıda güvenli çok sekmeli ping sıralaması desteklenmiyor.";
      if (!locked) emit();
      return locked && saved;
    } catch {
      issue = "Ping işlemi güvenli biçimde kilitlenemedi.";
      emit();
      return false;
    }
  };

  const reload = () => {
    read();
    emit();
  };

  return {
    key,
    getSnapshot: () => {
      if (!ready) read();
      return snapshot;
    },
    getServerSnapshot: () => serverSnapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      if (listeners.size === 1 && typeof window !== "undefined") {
        window.addEventListener("storage", onStorage);
        window.addEventListener("stockbear:data-cleared", onDataCleared);
      }
      return () => {
        listeners.delete(listener);
        if (!listeners.size && typeof window !== "undefined") {
          window.removeEventListener("storage", onStorage);
          window.removeEventListener("stockbear:data-cleared", onDataCleared);
        }
      };
    },
    addDrawing(input: Omit<ChartDrawing, "id">) {
      return updateLocked((current) => ({
        ...current,
        drawings: [...current.drawings, { ...input, id: createId() }],
      }));
    },
    updateDrawing(id: string, changes: Pick<ChartDrawing, "name" | "color">) {
      return updateLocked((current) => ({
        ...current,
        drawings: current.drawings.map((drawing) => drawing.id === id ? { ...drawing, ...changes } : drawing),
      }));
    },
    removeDrawing(id: string) {
      return updateLocked((current) => ({ ...current, drawings: current.drawings.filter((drawing) => drawing.id !== id) }));
    },
    addSeries(name: string) {
      return updateLocked((current) => ({
        ...current,
        series: [...current.series, { id: createId(), name, nextSequence: 1 }],
      }));
    },
    renameSeries(id: string, name: string) {
      return updateLocked((current) => ({
        ...current,
        series: current.series.map((series) => series.id === id ? { ...series, name } : series),
      }));
    },
    async addPing(input: { seriesId: string; symbol: string; time: string; price: number; label?: string; note?: string; side?: "buy" | "sell" }) {
      return updateLocked((current) => {
        const series = current.series.find((item) => item.id === input.seriesId);
        if (!series) return current;
        const sequence = series.nextSequence;
        return {
          ...current,
          series: current.series.map((item) => item.id === input.seriesId
            ? { ...item, nextSequence: sequence + 1 }
            : item),
          pings: [...current.pings, {
            ...input,
            symbol: input.symbol.trim().toUpperCase(),
            id: createId(),
            sequence,
            createdAt: now(),
          }],
        };
      });
    },
    updatePing(id: string, changes: Pick<ChartPing, "label" | "note" | "side" | "nextPingId">) {
      return updateLocked((current) => ({
        ...current,
        pings: current.pings.map((ping) => ping.id === id ? { ...ping, ...changes } : ping),
      }));
    },
    removePing(id: string) {
      return updateLocked((current) => ({
        ...current,
        pings: current.pings.filter((ping) => ping.id !== id).map((ping) => ping.nextPingId === id
          ? { ...ping, nextPingId: undefined }
          : ping),
      }));
    },
  };

  function onStorage(event: StorageEvent) {
    if (event.key === key || event.key === null) reload();
  }

  function onDataCleared() {
    reload();
  }
}

const stores = new Map<string, ReturnType<typeof createChartPingStore>>();

function storeFor(scope: string) {
  const key = `stockbear.chartPings.${scope}`;
  const current = stores.get(key);
  if (current) return current;
  const lock: ExclusiveLock = async (name, action) => {
    if (typeof navigator === "undefined" || !navigator.locks) return false;
    await navigator.locks.request(name, { mode: "exclusive" }, action);
    return true;
  };
  const store = createChartPingStore(key, () => window.localStorage, lock, () => crypto.randomUUID());
  stores.set(key, store);
  return store;
}

export function useChartPings(scope: string) {
  const store = storeFor(scope);
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  return { ...snapshot, store };
}
