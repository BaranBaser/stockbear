/** Liveness only: deliberately independent of market providers and credentials. */
export function healthResponse(request: Request): Response | null {
  if (new URL(request.url).pathname !== "/health") return null;
  const allowed = request.method === "GET" || request.method === "HEAD";
  return new Response(
    request.method === "HEAD"
      ? null
      : JSON.stringify({ status: allowed ? "ok" : "method_not_allowed" }),
    {
      status: allowed ? 200 : 405,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        ...(allowed ? {} : { allow: "GET, HEAD" }),
      },
    },
  );
}

export function applyResponsePolicy(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Frame-Options", "DENY");
  // HTML contains route state; avoid old HTML referencing removed asset chunks.
  if (headers.get("content-type")?.includes("text/html")) {
    headers.set("cache-control", "no-store");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
