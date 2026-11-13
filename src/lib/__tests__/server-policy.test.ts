import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { healthResponse, applyResponsePolicy } from "../server-policy";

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
