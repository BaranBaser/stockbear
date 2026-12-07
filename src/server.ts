import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { healthResponse, applyResponsePolicy } from "./lib/server-policy";
import { createRequestNonce, withRequestNonce } from "./lib/request-context.server";
import { createRpcPolicy } from "./lib/rpc-policy.server";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;
const deployedOnVercel = process.env.VERCEL === "1";
const guardRpc = createRpcPolicy({ trustVercelProxy: deployedOnVercel });

function getAuthOrigin(value: string | undefined) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))
      ? url.origin
      : undefined;
  } catch {
    return undefined;
  }
}
const authOrigin = getAuthOrigin(import.meta.env.VITE_SUPABASE_URL);

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const secure = new URL(request.url).protocol === "https:" ||
      (deployedOnVercel && request.headers.get("x-forwarded-proto") === "https");
    const transport = { secure };
    const health = healthResponse(request);
    if (health) return applyResponsePolicy(health, transport);
    const admission = guardRpc(request);
    if (admission instanceof Response) return applyResponsePolicy(admission, transport);
    const nonce = createRequestNonce();
    const htmlTransport = { ...transport, nonce: import.meta.env.PROD ? nonce : undefined, authOrigin };
    try {
      const handler = await getServerEntry();
      const response = await withRequestNonce(nonce, () => handler.fetch(request, env, ctx));
      return applyResponsePolicy(await normalizeCatastrophicSsrResponse(response), htmlTransport);
    } catch (error) {
      console.error(error);
      return applyResponsePolicy(new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      }), htmlTransport);
    } finally {
      admission?.();
    }
  },
};
