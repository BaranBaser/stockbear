// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "../useAuth";

const { fake } = vi.hoisted(() => ({
  fake: { getSession: vi.fn(), getUser: vi.fn(), onAuthStateChange: vi.fn() },
}));
vi.mock("../auth-client", async (original) => ({
  ...(await original<typeof import("../auth-client")>()),
  getAuthClient: () => ({ auth: fake }),
}));
beforeEach(() => {
  vi.clearAllMocks();
  fake.getUser.mockImplementation(async (token: string) => ({ data: { user: { id: token } }, error: null }));
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("auth lifecycle", () => {
  it("does not expose an account when Supabase verifies a different user ID", async () => {
    fake.getSession.mockResolvedValue({
      data: { session: { access_token: "token", user: { id: "stored-user" } } },
      error: null,
    });
    fake.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
    fake.getUser.mockResolvedValueOnce({ data: { user: { id: "other-user" } }, error: null });
    const hook = renderHook(useAuth);
    await waitFor(() => expect(hook.result.current.error).toBeTruthy());
    expect(hook.result.current.user).toBeNull();
    expect(hook.result.current.guestFallback).toBe(false);
  });

  it("discards an in-flight identity check when a newer account signs in", async () => {
    fake.getSession.mockResolvedValue({ data: { session: null }, error: null });
    let listener!: (event: string, session: unknown) => void;
    fake.onAuthStateChange.mockImplementation((callback) => {
      listener = callback;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
    let oldCheck!: (value: unknown) => void;
    fake.getUser.mockImplementationOnce(() => new Promise((resolve) => { oldCheck = resolve; }));
    const hook = renderHook(useAuth);
    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    act(() => listener("SIGNED_IN", { access_token: "old", user: { id: "old" } }));
    await waitFor(() => expect(fake.getUser).toHaveBeenCalledWith("old"));
    act(() => listener("SIGNED_IN", { access_token: "new", user: { id: "new" } }));
    await waitFor(() => expect(hook.result.current.user?.id).toBe("new"));
    await act(async () => oldCheck({ data: { user: { id: "old" } }, error: null }));
    expect(hook.result.current.user?.id).toBe("new");
  });

  it("ignores an older initial session after a newer auth event and unsubscribes on unmount", async () => {
    let resolveInitial!: (value: unknown) => void;
    fake.getSession.mockReturnValue(
      new Promise((resolve) => {
        resolveInitial = resolve;
      }),
    );
    let listener!: (event: string, session: unknown) => void;
    const unsubscribe = vi.fn();
    fake.onAuthStateChange.mockImplementation((callback) => {
      listener = callback;
      return { data: { subscription: { unsubscribe } } };
    });
    const hook = renderHook(useAuth);
    act(() => listener("SIGNED_IN", { access_token: "new-user", user: { id: "new-user" } }));
    await act(async () =>
      resolveInitial({
        data: { session: { access_token: "old-user", user: { id: "old-user" } } },
        error: null,
      }),
    );
    await waitFor(() => expect(hook.result.current.user?.id).toBe("new-user"));
    hook.unmount();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });
  it("recognizes recovery and clears it when the password flow completes", async () => {
    fake.getSession.mockResolvedValue({ data: { session: null }, error: null });
    let listener!: (event: string, session: unknown) => void;
    fake.onAuthStateChange.mockImplementation((callback) => {
      listener = callback;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
    const hook = renderHook(useAuth);
    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    act(() => listener("PASSWORD_RECOVERY", { access_token: "recovery-user", user: { id: "recovery-user" } }));
    await waitFor(() => expect(hook.result.current.recovery).toBe(true));
    act(() => hook.result.current.finishRecovery());
    expect(hook.result.current.recovery).toBe(false);
    expect(sessionStorage.getItem("stockbear.recovery")).toBeNull();
  });
  it("does not crash the auth callback when session storage is blocked", async () => {
    fake.getSession.mockResolvedValue({ data: { session: null }, error: null });
    let listener!: (event: string, session: unknown) => void;
    fake.onAuthStateChange.mockImplementation((callback) => {
      listener = callback;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
    const hook = renderHook(useAuth);
    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    act(() => listener("PASSWORD_RECOVERY", { access_token: "user", user: { id: "user" } }));
    await waitFor(() => expect(hook.result.current.user?.id).toBe("user"));
    expect(hook.result.current.recovery).toBe(true);
  });
});
