import { createContext, createElement, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { accountDataScope, createLocalDataStores, DATA_KEYS, type LocalDataGroup, type LocalDataIssue, type LocalDataScope } from "./local-data";
import { useAuth } from "./useAuth";

const makeStores = (scope: LocalDataScope) => createLocalDataStores(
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
  scope,
);

const pendingStores = createLocalDataStores(() => {
  throw new Error("Account scope is pending");
});
const ScopeContext = createContext<{ scope: LocalDataScope | null; stores: typeof pendingStores }>({
  scope: null, stores: pendingStores,
});
const doNotSubscribe = () => () => {};

export function AccountDataProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const client = useQueryClient();
  const canRead = !auth.loading && (!auth.error || auth.guestFallback);
  const scope = canRead ? accountDataScope(auth.error ? undefined : auth.user?.id) : null;
  const value = useMemo(() => ({ scope, stores: scope ? makeStores(scope) : pendingStores }), [scope]);
  useEffect(() => {
    if (!scope) return;
    return () => {
      const filter = { queryKey: ["account-data", scope] };
      void client.cancelQueries(filter);
      client.removeQueries(filter);
    };
  }, [client, scope]);
  return createElement(ScopeContext.Provider, { value }, children);
}

export function useAccountDataScope() {
  return useContext(ScopeContext).scope;
}

export function useLocalDataControls() {
  const { scope, stores } = useContext(ScopeContext);
  return {
    scope,
    reload: () => { if (scope) Object.values(stores).forEach((store) => store.reload()); },
    copyLegacy: (group: LocalDataGroup) => scope !== null && stores[group].copyLegacy(DATA_KEYS[group]),
  };
}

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
  const { scope } = useContext(ScopeContext);
  const snapshot = useSyncExternalStore(
    scope ? store.subscribe : doNotSubscribe,
    scope ? store.getSnapshot : store.getServerSnapshot,
    store.getServerSnapshot,
  );
  const storage: LocalDataStatus = {
    ready: snapshot.ready,
    issue: snapshot.issue,
    key: store.key,
    reload: () => { if (scope) store.reload(); },
    readBackup: () => scope ? store.readBackup() : null,
  };
  return { data: snapshot.data, storage };
}

export function useWatchlist() {
  const { stores } = useContext(ScopeContext);
  const { data: list, storage } = useLocalData(stores.watchlist);
  return {
    list,
    storage,
    toggle: stores.watchlist.toggle,
    save: stores.watchlist.save,
    has: (symbol: string) => list.includes(symbol.includes(":") ? symbol : symbol.trim().toUpperCase()),
  };
}

export function usePortfolio() {
  const { stores } = useContext(ScopeContext);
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
  const { stores } = useContext(ScopeContext);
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

export function useAlarmHistory() {
  const { stores } = useContext(ScopeContext);
  const { data: entries, storage } = useLocalData(stores.alarmHistory);
  return {
    entries,
    storage,
    add: stores.alarmHistory.add,
    claim: stores.alarmHistory.claim,
    clear: stores.alarmHistory.clear,
  };
}
