import assert from "node:assert/strict";

const [base, build] = process.argv.slice(2);
assert(
  base && /^[\w.-]+$/.test(build ?? ""),
  "Kullanım: node scripts/smoke.mjs <adres> <sürüm>",
);
const response = await fetch(new URL("/piyasa", base), {
  redirect: "error",
  signal: AbortSignal.timeout(10_000),
});
assert.equal(response.status, 200);
assert.match(response.headers.get("content-type") ?? "", /text\/html/);
const page = await response.text();
assert(
  page.includes(`name="stockbear-build" content="${build}"`),
  "StockBear sürümü uyuşmuyor",
);
assert(
  page.includes("Fiyat verisi yok") &&
    page.includes("TSKB") &&
    page.toLocaleLowerCase("tr").includes("türkiye sınai"),
  "BIST piyasa içeriği eksik",
);
console.log(`StockBear piyasa smoke: ${build}`);
await fetch(new URL("/grafik", base), {
  redirect: "manual",
  signal: AbortSignal.timeout(10_000),
});
const afterChart = await fetch(new URL("/piyasa", base), {
  redirect: "error",
  signal: AbortSignal.timeout(10_000),
});
assert.equal(
  afterChart.status,
  200,
  "Grafik isteğinden sonra piyasa kendi rotasında açılmalı",
);
