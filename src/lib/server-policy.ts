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

export function applyResponsePolicy(response: Response, transport: {
  secure?: boolean;
  nonce?: string;
  authOrigin?: string;
} = {}): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");
  if (transport.secure) headers.set("Strict-Transport-Security", "max-age=31536000");
  // HTML contains route state; avoid old HTML referencing removed asset chunks.
  if (headers.get("content-type")?.includes("text/html")) {
    headers.set("cache-control", "no-store");
    if (transport.nonce) {
      const connect = ["'self'"];
      if (transport.authOrigin) connect.push(transport.authOrigin);
      headers.set("Content-Security-Policy", [
        "default-src 'self'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
        "form-action 'self'", `script-src 'self' 'nonce-${transport.nonce}'`,
        "style-src 'self' 'unsafe-inline'",
        "font-src 'self' data:", "img-src 'self' data: blob: https:",
        "worker-src 'self' blob:", "connect-src " + connect.join(" "),
      ].join("; "));
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
