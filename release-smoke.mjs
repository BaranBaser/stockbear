import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import app from "./package.json" with { type: "json" };

let server;
try {
  let base = process.argv[2];
  if (!base) {
    server = spawn(
      process.execPath,
      [fileURLToPath(new URL("./.output/server/index.mjs", import.meta.url))],
      {
        env: {
          ...process.env,
          HOST: "127.0.0.1",
          PORT: "0",
          NODE_ENV: "production",
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error("Release server did not start within 15s")),
        15000,
      );
      server.once("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
      server.once("exit", (code) => {
        clearTimeout(timeout);
        reject(new Error(`Release server exited: ${code}`));
      });
      let output = "";
      server.stdout.on("data", (chunk) => {
        output += chunk;
        const match = output.match(
          /Listening on:\s+(http:\/\/127\.0\.0\.1:\d+)/,
        );
        if (match) {
          clearTimeout(timeout);
          resolve(match[1]);
        }
      });
    });
  }
  const fetchPath = (path, options = {}) =>
    fetch(new URL(path, base), {
      ...options,
      signal: AbortSignal.timeout(15000),
    });
  const health = await fetchPath("/health");
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok" });
  assert.equal((await fetchPath("/health", { method: "HEAD" })).status, 200);
  assert.equal((await fetchPath("/health", { method: "POST" })).status, 405);
  const paths = [
    "/",
    "/piyasa",
    "/analiz?symbol=THYAO",
    "/grafik?symbol=THYAO",
    "/takip",
    "/portfoy",
    "/alarm",
    "/ayarlar",
    "/ai",
    "/screener",
    "/haberler",
    "/takvim",
    "/rapor",
    "/karsilastir",
    "/simulasyon",
  ];
  const documents = await Promise.all(
    paths.map(async (path) => {
      const response = await fetchPath(path);
      assert.equal(response.status, 200, path);
      assert.match(response.headers.get("content-type"), /text\/html/);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(response.headers.get("x-content-type-options"), "nosniff");
      const html = await response.text();
      assert.match(html, /<html[^>]+lang="tr"/);
      assert.doesNotMatch(html, /rel="manifest"/);
      if (path === "/" || path === "/ayarlar") {
        assert.ok(html.replace(/<!-- -->/g, "").includes(`Sürüm ${app.version}</p>`), `Missing app version on ${path}`);
      }
      return html;
    }),
  );
  const assets = [
    ...new Set(
      documents.flatMap((html) =>
        [
          ...html.matchAll(/(?:src|href)="(\/assets\/[^"?]+\.(?:js|css))"/g),
        ].map((match) => match[1]),
      ),
    ),
  ];
  assert.ok(assets.length > 0, "No built assets found");
  await Promise.all(
    assets.map(async (path) =>
      assert.equal((await fetchPath(path)).status, 200, path),
    ),
  );
  assert.equal((await fetchPath("/release-check-not-found")).status, 404);
  const worker = await fetchPath("/sw.js");
  assert.equal(worker.status, 200);
  assert.match(worker.headers.get("content-type"), /javascript/);
  assert.match(await worker.text(), /registration\.unregister/);
  console.log(
    `Release smoke passed: health methods, ${paths.length} pages, ${assets.length} assets, 404 and retired worker.`,
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  server?.kill();
}
