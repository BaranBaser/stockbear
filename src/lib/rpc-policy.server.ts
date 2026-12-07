import { isIP } from "node:net";

export const serverFunctionBase = "/_serverFn";

export function createRpcPolicy({
  now = Date.now,
  windowMs = 60_000,
  limit = 90,
  capacity = 2_048,
  maxActive = 36,
  trustVercelProxy = false,
} = {}) {
  const clients = new Map<string, { remaining: number; until: number }>();
  let active = 0;
  const respond = (status: number, message: string, extra: Record<string, string> = {}) => Response.json(
    { error: message },
    { status, headers: { "cache-control": "no-store", ...extra } },
  );
  const busy = () => respond(429, "Çok fazla piyasa isteği. Bir süre sonra tekrar dene.", { "Retry-After": "60" });

  return (request: Request): Response | (() => void) | null => {
    const url = new URL(request.url);
    if (!url.pathname.startsWith(serverFunctionBase + "/")) return null;
    if (request.method !== "GET") return respond(405, "Desteklenmeyen istek.", { Allow: "GET" });
    if (url.search.length > 8_192 || url.pathname.length > 512) return respond(414, "İstek adresi çok uzun.");
    if (active >= maxActive) return busy();

    const forwarded = trustVercelProxy ? request.headers.get("x-vercel-forwarded-for")?.trim() ?? "" : "";
    const address = request as Request & { context?: { clientAddress?: string }; ip?: string };
    const peer = address.context?.clientAddress ?? address.ip ?? "";
    const key = isIP(forwarded) ? forwarded : isIP(peer) ? peer : "@shared";
    const at = now();
    let entry = clients.get(key);
    if (!entry || entry.until <= at) {
      if (clients.size >= capacity && !entry) {
        for (const [id, state] of clients) if (state.until <= at) clients.delete(id);
        if (clients.size >= capacity) return busy();
      }
      entry = { remaining: limit, until: at + windowMs };
      clients.set(key, entry);
    }
    if (entry.remaining <= 0) return busy();
    entry.remaining--;
    active++;
    let released = false;
    return () => {
      if (!released) active--;
      released = true;
    };
  };
}
