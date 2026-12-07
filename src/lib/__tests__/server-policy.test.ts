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

  it("retires an old worker without intercepting requests or deleting records", async () => {
    const events: Record<
      string,
      (event: { waitUntil: (task: Promise<unknown>) => void }) => void
    > = {};
    const unregister = vi.fn().mockResolvedValue(true);
    const skipWaiting = vi.fn();
    runInNewContext(
      readFileSync(new URL("../../../public/sw.js", import.meta.url), "utf8"),
      {
        self: {
          addEventListener: (name: string, fn: (typeof events)[string]) => {
            events[name] = fn;
          },
          skipWaiting,
          registration: { unregister },
        },
      },
    );
    events.install({ waitUntil: vi.fn() });
    const waitUntil = vi.fn();
    events.activate({ waitUntil });
    expect(skipWaiting).toHaveBeenCalledOnce();
    expect(unregister).toHaveBeenCalledOnce();
    expect(waitUntil).toHaveBeenCalledWith(expect.any(Promise));
    expect(events.fetch).toBeUndefined();
  });
});
