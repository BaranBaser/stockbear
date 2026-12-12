import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

describe("opt-in offline worker", () => {
  function offlineWorker() {
    type WorkerEvent = {
      request?: Request;
      data?: string;
      waitUntil: (task: Promise<unknown>) => void;
      respondWith: (task: Promise<Response>) => void;
    };
    const events: Record<string, (event: WorkerEvent) => void> = {};
    const fetch = vi.fn();
    const addAll = vi.fn().mockResolvedValue(undefined);
    const match = vi.fn().mockImplementation(() => new Response("offline page"));
    const remove = vi.fn().mockResolvedValue(true);
    const claim = vi.fn().mockResolvedValue(undefined);
    const skipWaiting = vi.fn().mockResolvedValue(undefined);
    runInNewContext(
      readFileSync(new URL("../../../public/pwa-worker.js", import.meta.url), "utf8"),
      {
        URL, Request, Response, fetch,
        caches: {
          open: vi.fn().mockResolvedValue({ addAll, match }),
          keys: vi.fn().mockResolvedValue(["unrelated", "stockbear-offline-shell-v1", "stockbear-offline-shell-v2"]),
          delete: remove,
        },
        self: {
          addEventListener: (name: string, fn: (typeof events)[string]) => {
            events[name] = fn;
          },
          skipWaiting,
          clients: { claim },
          location: { origin: "https://stockbear.example" },
        },
      },
    );
    return { events, fetch, addAll, match, remove, claim, skipWaiting };
  }

  it("installs only the public offline files and retires its own previous cache", async () => {
    const { events, addAll, remove, claim, skipWaiting } = offlineWorker();
    const waitUntil = vi.fn();
    const respondWith = vi.fn();
    events.install({ waitUntil, respondWith });
    await waitUntil.mock.calls[0][0];
    const files: Request[] = addAll.mock.calls[0][0];
    expect(files.map(({ url }) => new URL(url).pathname))
      .toEqual(["/offline.html", "/stockbear-logo.png", "/favicon.ico"]);
    expect(files.every(({ credentials, redirect }) => credentials === "omit" && redirect === "error")).toBe(true);
    events.activate({ waitUntil, respondWith });
    await waitUntil.mock.calls[1][0];
    expect(remove).toHaveBeenCalledExactlyOnceWith("stockbear-offline-shell-v1");
    expect(claim).toHaveBeenCalledOnce();
    expect(skipWaiting).not.toHaveBeenCalled();
    events.message({ data: "activate-update", waitUntil, respondWith });
    expect(skipWaiting).toHaveBeenCalledOnce();
  });

  it("keeps API, writes and cross-origin requests out of offline handling", () => {
    const { events, match } = offlineWorker();
    const respondWith = vi.fn();
    const waitUntil = vi.fn();
    for (const request of [
      new Request("https://stockbear.example/_serverFn/test"),
      new Request("https://stockbear.example/api/quotes"),
      new Request("https://stockbear.example/portfoy", { method: "POST" }),
      new Request("https://auth.example/api/data"),
    ]) {
      events.fetch({ request, respondWith, waitUntil });
    }
    expect(respondWith).not.toHaveBeenCalled();
    expect(match).not.toHaveBeenCalled();
  });

  it("uses network navigation first and serves only the generic 503 offline document on failure", async () => {
    const { events, fetch, match } = offlineWorker();
    const waitUntil = vi.fn();
    const respondWith = vi.fn();
    const request = new Request("https://stockbear.example/portfoy?code=private");
    Object.defineProperty(request, "mode", { value: "navigate" });
    const online = new Response("online");
    fetch.mockResolvedValueOnce(online).mockRejectedValueOnce(new Error("offline"));
    events.fetch({ request, respondWith, waitUntil });
    expect(await respondWith.mock.calls[0][0]).toBe(online);
    expect(match).not.toHaveBeenCalled();
    events.fetch({ request, respondWith, waitUntil });
    const response: Response = await respondWith.mock.calls[1][0];
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("offline page");
    expect(match).toHaveBeenCalledExactlyOnceWith(new URL("https://stockbear.example/offline.html"));
  });
});
