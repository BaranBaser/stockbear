const CACHE_PREFIX = "stockbear-offline-shell-";
const CACHE_NAME = CACHE_PREFIX + "v1";
const OFFLINE_PATH = "/offline.html";
const PUBLIC_FILES = [OFFLINE_PATH, "/stockbear-logo.png", "/favicon.ico"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(PUBLIC_FILES.map((path) => new Request(new URL(path, self.location.origin), {
        cache: "reload",
        credentials: "omit",
        redirect: "error",
      }))),
    ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data === "activate-update") event.waitUntil(self.skipWaiting());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // Keep API and server actions outside the worker's fetch handler.
  if (url.pathname.startsWith("/_serverFn/") || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      const offline = await cache.match(new URL(OFFLINE_PATH, self.location.origin));
      if (!offline) return Response.error();
      return new Response(offline.body, {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
      });
    }));
  } else if (!url.search && PUBLIC_FILES.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE_NAME).then(async (cache) =>
      await cache.match(request) ?? fetch(request),
    ));
  }
});
