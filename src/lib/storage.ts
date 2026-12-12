import { useSyncExternalStore } from "react";
import { createLocalDataStores, type LocalDataIssue } from "./local-data";

const stores = createLocalDataStores(
  () => window.localStorage,
  (listener) => {
    const onStorage = (event: StorageEvent) => {
      try {
        if (event.storageArea === window.localStorage) listener(event.key);
      } catch {
        listener(event.key);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  },
);

export type LocalDataStatus = {
  ready: boolean;
  issue: LocalDataIssue | null;
  key: string;
  reload: () => void;
  readBackup: () => string | null;
};

function useLocalData<T>(store: {
  getSnapshot: () => { data: T; ready: boolean; issue: LocalDataIssue | null };
  getServerSnapshot: () => {
    data: T;
    ready: boolean;
    issue: LocalDataIssue | null;
  };
  subscribe: (listener: () => void) => () => void;
  key: string;
  reload: () => void;
  readBackup: () => string | null;
}) {
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  const storage: LocalDataStatus = {
    ready: snapshot.ready,
    issue: snapshot.issue,
    key: store.key,
    reload: store.reload,
    readBackup: store.readBackup,
  };
  return { data: snapshot.data, storage };
}

export function reloadLocalData() {
  Object.values(stores).forEach((store) => store.reload());
}

export function useWatchlist() {
  const { data: list, storage } = useLocalData(stores.watchlist);
  return {
    list,
    storage,
    toggle: stores.watchlist.toggle,
    save: stores.watchlist.save,
    has: (symbol: string) => list.includes(symbol.trim().toUpperCase()),
  };
}

export function usePortfolio() {
  const { data: items, storage } = useLocalData(stores.portfolio);
  return {
    items,
    storage,
    add: stores.portfolio.add,
    remove: stores.portfolio.remove,
    save: stores.portfolio.save,
  };
}

export function useAlarms() {
  const { data: alarms, storage } = useLocalData(stores.alarms);
  return {
    alarms,
    storage,
    add: stores.alarms.add,
    remove: stores.alarms.remove,
    toggle: stores.alarms.toggle,
    check: stores.alarms.check,
  };
}

async function withAlarmHistoryLock(action: () => boolean) {
  if (typeof navigator === "undefined" || !navigator.locks) return false;
  return navigator.locks.request(stores.alarmHistory.key, { mode: "exclusive" }, action);
}

const claimAlarmHistory = (event: Parameters<typeof stores.alarmHistory.claim>[0]) =>
  withAlarmHistoryLock(() => stores.alarmHistory.claim(event));
const clearAlarmHistory = () => withAlarmHistoryLock(stores.alarmHistory.clear);

export function useAlarmHistory() {
  const { data: entries, storage } = useLocalData(stores.alarmHistory);
  return {
    entries,
    storage,
    add: stores.alarmHistory.add,
    claim: claimAlarmHistory,
    clear: clearAlarmHistory,
  };
}
