import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { healthResponse, applyResponsePolicy } from "../server-policy";
import { createRpcPolicy } from "../rpc-policy.server";

describe("release server behavior", () => {
  it("serves liveness for GET/HEAD without leaking configuration", async () => {
    const get = healthResponse(new Request("https://example.test/health"))!;
    expect(get.status).toBe(200);
    expect(await get.json()).toEqual({ status: "ok" });
    const head = healthResponse(
      new Request("https://example.test/health", { method: "HEAD" }),
    )!;
    expect(head.status).toBe(200);
    expect(await head.text()).toBe("");
    expect(head.headers.get("cache-control")).toBe("no-store");
    expect(healthResponse(new Request("https://example.test/"))).toBeNull();
    const post = healthResponse(
      new Request("https://example.test/health", { method: "POST" }),
    )!;
    expect(post.status).toBe(405);
    expect(post.headers.get("allow")).toBe("GET, HEAD");
  });

  it("preserves errors, redirects, cookies and bodies while preventing stale HTML", async () => {
    const response = applyResponsePolicy(
      new Response("problem", {
        status: 503,
        headers: {
          "content-type": "text/html",
          "set-cookie": "session=test; HttpOnly",
        },
      }),
    );
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("problem");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("set-cookie")).toBe("session=test; HttpOnly");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    const redirect = applyResponsePolicy(
      Response.redirect("https://example.test/next", 302),
    );
    expect(redirect.headers.get("location")).toBe("https://example.test/next");
    expect(redirect.status).toBe(302);
  });

  it("adds nonce-based HTML policy and only issues HSTS for trusted HTTPS", () => {
    const html = () => new Response("<p>test</p>", { headers: { "content-type": "text/html" } });
    const response = applyResponsePolicy(html(), { secure: true, nonce: "testNonce", authOrigin: "https://auth.example" });
    expect(response.headers.get("strict-transport-security")).toBe("max-age=31536000");
    const csp = response.headers.get("content-security-policy");
    expect(csp).toContain("script-src 'self' 'nonce-testNonce'");
    expect(csp).toContain("connect-src 'self' https://auth.example");
    expect(response.headers.get("permissions-policy")).toContain("geolocation=()");
    expect(applyResponsePolicy(html()).headers.has("strict-transport-security")).toBe(false);
    expect(applyResponsePolicy(Response.json({ ok: true }), { nonce: "secret" }).headers.has("content-security-policy")).toBe(false);
  });

  it("caps public RPC methods, URL size, concurrency and per-client budget", () => {
    let clock = 0;
    const guard = createRpcPolicy({ maxActive: 1, limit: 1, windowMs: 1000, now: () => clock });
    const url = "https://example.test/_serverFn/market";
    expect(guard(new Request("https://example.test/analiz"))).toBeNull();
    expect(guard(new Request(url, { method: "POST" }))).toHaveProperty("status", 405);
    expect(guard(new Request(url + "?x=" + "x".repeat(9000)))).toHaveProperty("status", 414);
    const release = guard(new Request(url));
    expect(guard(new Request(url))).toHaveProperty("status", 429);
    if (typeof release !== "function") throw new Error("RPC was not admitted");
    release();
    release();
    expect(guard(new Request(url, { headers: { "x-forwarded-for": "192.0.2.12" } }))).toHaveProperty("status", 429);
    clock = 1000;
    expect(typeof guard(new Request(url))).toBe("function");
  });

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
      readFileSync(new URL("../../../public/sw.js", import.meta.url), "utf8"),
      {
        URL, Request, Response, fetch,
        caches: {
          open: vi.fn().mockResolvedValue({ addAll, match }),
          keys: vi.fn().mockResolvedValue(["unrelated", "stockbear-offline-shell-v0", "stockbear-offline-shell-v1"]),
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
    expect(remove).toHaveBeenCalledExactlyOnceWith("stockbear-offline-shell-v0");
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
