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
  assert.equal((await fetchPath("/licenses/inter-OFL.txt")).status, 200);
  const rpcPost = await fetchPath("/_serverFn/release-smoke", { method: "POST" });
  assert.equal(rpcPost.status, 405);
  assert.equal(rpcPost.headers.get("allow"), "GET");
  assert.equal((await fetchPath(`/_serverFn/release-smoke?x=${"x".repeat(8300)}`)).status, 414);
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
  const nonces = new Set();
  const documents = await Promise.all(
    paths.map(async (path) => {
      const response = await fetchPath(path);
      assert.equal(response.status, 200, path);
      assert.match(response.headers.get("content-type"), /text\/html/);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(response.headers.get("x-content-type-options"), "nosniff");
      const html = await response.text();
      const nonce = response.headers.get("content-security-policy")?.match(/'nonce-([\w+/=]+)'/)?.[1];
      assert.ok(nonce, `Missing CSP nonce on ${path}`);
      assert.ok(!nonces.has(nonce), `Reused CSP nonce on ${path}`);
      nonces.add(nonce);
      const inlineScripts = [...html.matchAll(/<script\b([^>]*)>/g)].filter(([, attrs]) => !/\bsrc=/.test(attrs));
      assert.ok(inlineScripts.length > 0, `Missing SSR scripts on ${path}`);
      assert.ok(inlineScripts.every(([, attrs]) => attrs.includes(`nonce="${nonce}"`)), `Inconsistent SSR nonce on ${path}`);
      assert.match(html, /<html[^>]+lang="tr"/);
      assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
      assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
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
  assert.match(await worker.text(), /stockbear-offline-shell-/);
  const manifestResponse = await fetchPath("/manifest.webmanifest");
  assert.equal(manifestResponse.status, 200);
  assert.match(manifestResponse.headers.get("content-type"), /json/);
  const manifest = await manifestResponse.json();
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.icons.some(({ purpose }) => purpose === "maskable"));
  for (const icon of manifest.icons) {
    const image = await fetchPath(icon.src);
    assert.equal(image.status, 200);
    assert.match(image.headers.get("content-type"), /image\/png/);
    const bytes = Buffer.from(await image.arrayBuffer());
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], icon.sizes.split("x").map(Number));
  }
  assert.match(await (await fetchPath("/offline.html")).text(), /Bağlantı kurulamadı/);
  console.log(
    `Release smoke passed: health methods, ${paths.length} pages, ${assets.length} assets, 404 and PWA files.`,
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  server?.kill();
}
