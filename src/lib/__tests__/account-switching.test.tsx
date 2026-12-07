// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "../useAuth";
import { AccountDataProvider, useLocalDataControls, usePortfolio, useWatchlist } from "../storage";
import { accountDataScope, DATA_KEYS, scopedDataKey } from "../local-data";
import { exportLocalRecords } from "../preferences";

const { auth } = vi.hoisted(() => ({
  auth: { getSession: vi.fn(), getUser: vi.fn(), onAuthStateChange: vi.fn() },
}));
vi.mock("../auth-client", async (original) => ({
  ...await original<typeof import("../auth-client")>(),
  getAuthClient: () => ({ auth }),
}));
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

const a = { symbol: "THYAO", lots: 2, avgPrice: 10 };
const guest = { symbol: "ASELS", lots: 1, avgPrice: 20 };
const b = { symbol: "AKBNK", lots: 3, avgPrice: 30 };

function mount() {
  auth.getUser.mockImplementation(async (token: string) => ({ data: { user: { id: token } }, error: null }));
  const listeners = new Set<(event: string, session: unknown) => void>();
  auth.onAuthStateChange.mockImplementation((listener) => {
    listeners.add(listener);
    return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
  });
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <AuthProvider><AccountDataProvider>{children}</AccountDataProvider></AuthProvider>
    </QueryClientProvider>
  );
  return {
    client, wrapper,
    emit: (id?: string) => act(() => listeners.forEach((listener) =>
      listener(id ? "SIGNED_IN" : "SIGNED_OUT", id ? { access_token: id, user: { id } } : null),
    )),
  };
}

it("does not render scoped data before authentication and isolates A, B and guest", async () => {
  const harness = mount();
  let resolveInitial!: (value: unknown) => void;
  auth.getSession.mockImplementation(() => new Promise((resolve) => { resolveInitial = resolve; }));
  for (const [id, item] of [[undefined, guest], ["a", a], ["b", b]] as const) {
    localStorage.setItem(scopedDataKey("portfolio", accountDataScope(id)), JSON.stringify([item]));
  }
  const seen: string[][] = [];
  const hook = renderHook(() => {
    const portfolio = usePortfolio();
    seen.push(portfolio.items.map(({ symbol }) => symbol));
    return portfolio;
  }, { wrapper: harness.wrapper });
  expect(hook.result.current.storage.ready).toBe(false);
  expect(seen.flat()).toEqual([]);
  harness.emit();
  expect(hook.result.current.items).toEqual([guest]);
  harness.emit("a");
  await waitFor(() => expect(hook.result.current.items).toEqual([a]));
  const key = ["account-data", "user.a", "portfolio-prices"];
  let finish!: (value: string) => void;
  const pending = harness.client.fetchQuery({
    queryKey: key,
    queryFn: () => new Promise<string>((resolve) => { finish = resolve; }),
  }).catch(() => null);
  harness.emit();
  expect(hook.result.current.items).toEqual([guest]);
  const start = seen.length;
  harness.emit("b");
  await act(async () => {
    finish("old response");
    resolveInitial({ data: { session: { access_token: "a", user: { id: "a" } } }, error: null });
    await pending;
  });
  await waitFor(() => expect(hook.result.current.items).toEqual([b]));
  expect(seen.slice(start).flat()).not.toContain(a.symbol);
  expect(harness.client.getQueryData(key)).toBeUndefined();
  harness.emit("a");
  await waitFor(() => expect(hook.result.current.items).toEqual([a]));
});

it("refreshes only its scoped collections and copies legacy records explicitly without overwrite", async () => {
  const harness = mount();
  auth.getSession.mockResolvedValue({ data: { session: { access_token: "a", user: { id: "a" } } }, error: null });
  localStorage.setItem(DATA_KEYS.portfolio, JSON.stringify([a]));
  const hook = renderHook(() => ({ portfolio: usePortfolio(), watch: useWatchlist(), controls: useLocalDataControls() }), { wrapper: harness.wrapper });
  await waitFor(() => expect(hook.result.current.portfolio.storage.ready).toBe(true));
  expect(hook.result.current.portfolio.items).toEqual([]);
  expect(exportLocalRecords(localStorage, "user.a").records[DATA_KEYS.portfolio]).toBeUndefined();
  act(() => { expect(hook.result.current.controls.copyLegacy("portfolio")).toBe(true); });
  expect(hook.result.current.portfolio.items).toEqual([a]);
  expect(exportLocalRecords(localStorage, "user.a").records[DATA_KEYS.portfolio]).toEqual([a]);
  expect(localStorage.getItem(DATA_KEYS.portfolio)).toBe(JSON.stringify([a]));
  expect(hook.result.current.controls.copyLegacy("portfolio")).toBe(false);
  const key = scopedDataKey("watchlist", "user.a");
  act(() => {
    localStorage.setItem(key, JSON.stringify(["NETGL"]));
    window.dispatchEvent(new StorageEvent("storage", { key, storageArea: localStorage }));
  });
  expect(hook.result.current.watch.list).toEqual(["NETGL"]);
  hook.unmount();
  const reloaded = renderHook(usePortfolio, { wrapper: harness.wrapper });
  await waitFor(() => expect(reloaded.result.current.items).toEqual([a]));
});

it("keeps the unverified account closed and never merges explicit guest changes when retry succeeds", async () => {
  const harness = mount();
  auth.getSession.mockResolvedValue({ data: { session: { access_token: "a", user: { id: "a" } } }, error: null });
  auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: { code: "unexpected_failure" } });
  localStorage.setItem(scopedDataKey("portfolio", "user.a"), JSON.stringify([a]));
  localStorage.setItem(scopedDataKey("portfolio", "guest"), JSON.stringify([guest]));
  const hook = renderHook(() => ({ auth: useAuth(), portfolio: usePortfolio() }), { wrapper: harness.wrapper });
  await waitFor(() => expect(hook.result.current.auth.error).toBeTruthy());
  expect(hook.result.current.auth.user).toBeNull();
  expect(hook.result.current.portfolio.storage.ready).toBe(false);
  expect(hook.result.current.portfolio.items).toEqual([]);

  act(() => hook.result.current.auth.continueAsGuest());
  expect(hook.result.current.portfolio.items).toEqual([guest]);
  act(() => { hook.result.current.portfolio.add(b); });
  act(() => hook.result.current.auth.retrySession());
  await waitFor(() => expect(hook.result.current.portfolio.items).toEqual([a]));
  expect(hook.result.current.auth.guestFallback).toBe(false);
  expect(JSON.parse(localStorage.getItem(scopedDataKey("portfolio", "guest"))!)).toEqual([guest, b]);
});
