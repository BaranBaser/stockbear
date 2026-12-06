import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

const [base = "http://127.0.0.1:3187", cdp = "http://127.0.0.1:9287"] =
  process.argv.slice(2);
const tab = await fetch(`${cdp}/json/new?about:blank`, { method: "PUT" });
assert(tab.ok, "Temiz Chromium sekmesi açılamadı");
const target = await tab.json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener("open", resolve, { once: true });
  ws.addEventListener("error", reject, { once: true });
});
let id = 0;
const waiting = new Map();
ws.addEventListener("message", ({ data }) => {
  const message = JSON.parse(data);
  if (!waiting.has(message.id)) return;
  const { resolve, reject } = waiting.get(message.id);
  waiting.delete(message.id);
  if (message.error) reject(new Error(message.error.message));
  else resolve(message.result);
});
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    waiting.set(++id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
  });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}
async function until(expression) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await evaluate(expression)) return;
    await delay(100);
  }
  assert.fail(expression);
}
async function visit(path) {
  await send("Page.navigate", { url: base + path });
  const pathname = new URL(path, base).pathname;
  await until(
    `location.pathname === ${JSON.stringify(pathname)} && document.readyState !== "loading"`,
  );
}
async function choose(label, query, symbol) {
  const input = `document.querySelector(${JSON.stringify(`input[role="combobox"][aria-label="${label}"]`)})`;
  await until(input + " !== null");
  // Wait for React hydration before sending text through the native input pipeline.
  await until(
    `Object.keys(${input}).some((key) => key.startsWith("__reactProps"))`,
  );
  await evaluate(`${input}.focus()`);
  await send("Input.insertText", { text: query });
  await until(
    `[...document.querySelectorAll('[role=option]')].some(el => el.textContent.startsWith(${JSON.stringify(symbol)}))`,
  );
  for (const [key, keyCode] of [
    ["ArrowDown", 40],
    ["Enter", 13],
  ]) {
    await send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key,
      windowsVirtualKeyCode: keyCode,
    });
  }
}

try {
  await send("Page.enable");
  await send("Network.enable");
  await send("Network.setBypassServiceWorker", { bypass: true });
  await send("Network.setBlockedURLs", {
    urls: ["*/_serverFn/*", "*fonts.googleapis.com/*", "*fonts.gstatic.com/*"],
  });
  await send("Emulation.setDeviceMetricsOverride", {
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `
    if (location.protocol === 'http:' && !sessionStorage.getItem('catalog-test')) {
      localStorage.setItem('stockbear.watchlist', '["QNBFB","BILINMEYEN"]');
      localStorage.setItem('stockbear.portfolio', '[{"symbol":"BILINMEYEN","lots":12,"avgPrice":42.75}]');
      localStorage.setItem('stockbear.alarms', '[{"id":"test","symbol":"BILINMEYEN","active":true,"type":"above","targetPrice":75}]');
      sessionStorage.setItem('catalog-test', 'yes');
    }
  `,
  });
  await visit("/piyasa");
  await until("document.body.textContent.includes('Fiyat verisi yok')");
  await evaluate(
    `document.querySelector('input[aria-label="Hisse ara"]:not([role])').focus()`,
  );
  await send("Input.insertText", { text: "qnbfb" });
  await until(
    "document.querySelectorAll('tbody tr').length === 1 && document.querySelector('tbody tr').textContent.includes('QNBTR')",
  );
  await choose("Hisse ara", "turkiye sinai", "TSKB");
  await until(
    "location.pathname === '/analiz' && location.search.includes('TSKB') && document.body.textContent.includes('Fiyat verisi yok')",
  );
  await visit("/grafik?symbol=THYAO");
  await choose("Grafik için pay ara", "qnbfb", "QNBTR");
  await until("location.search.includes('QNBTR')");
  await visit("/ai");
  await choose("Analiz edilecek pay veya fon", "zrgyo", "ZRGYO");
  await until("document.body.textContent.includes('ZRGYO')");
  await visit("/karsilastir");
  await choose("Karşılaştırılacak pay ara", "ISBTR", "ISBTR");
  await until("document.body.textContent.includes('ISBTR')");
  await visit("/screener");
  await evaluate(
    `document.querySelector('input[aria-label="Screener pay arama"]').focus()`,
  );
  await send("Input.insertText", { text: "net global" });
  await until(
    "document.querySelectorAll('tbody tr').length === 1 && document.querySelector('tbody tr').textContent.includes('NETGL') && document.querySelector('tbody tr').textContent.includes('Fiyat verisi yok')",
  );
  await visit("/rapor");
  await choose("Rapor için pay ara", "meysu", "MEYSU");
  await until(
    "document.body.textContent.includes('MEYSU') && document.body.textContent.includes('PNG ve PDF hazırlanamıyor') && [...document.querySelectorAll('button')].filter(button => /^(PNG|PDF) İndir$/.test(button.textContent.trim()) && button.disabled).length === 2",
  );
  for (const route of ["/takip", "/portfoy", "/alarm"]) {
    await visit(route);
    await until("document.body.textContent.includes('Eşleşme incelenmeli')");
  }
  const raw = JSON.parse(
    await evaluate("localStorage.getItem('stockbear.portfolio')"),
  );
  assert.deepEqual(raw, [{ symbol: "BILINMEYEN", lots: 12, avgPrice: 42.75 }]);
  console.log(
    "StockBear katalog tarayıcı kontrolü geçti (390 px, kotasyon servisi engelli)",
  );
} finally {
  ws.close();
  await fetch(`${cdp}/json/close/${target.id}`);
}
