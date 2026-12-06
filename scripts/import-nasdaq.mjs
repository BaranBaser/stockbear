import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";

const url = "https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt";
const directory = new URL("../src/lib/asset-data/", import.meta.url);
const output = new URL("nasdaq.json", directory);
const previous = new URL("nasdaq.previous.json", directory);
const action = process.argv[2];
const hash = (contents) => createHash("sha256").update(contents).digest("hex");
const read = async (file) => JSON.parse(await readFile(file, "utf8"));
const atomicWrite = async (file, value) => {
  const staging = new URL(file.href + "." + process.pid + ".tmp");
  await writeFile(staging, JSON.stringify(value) + "\n", { flag: "wx" });
  await rename(staging, file);
};

await mkdir(directory, { recursive: true });
if (action === "rollback") {
  await atomicWrite(output, await read(previous));
  process.exit(0);
}
if (!["sync", "diff"].includes(action)) throw new Error("sync | diff | rollback");
const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
if (!response.ok) throw new Error("Nasdaq HTTP " + response.status);
const raw = await response.text();
const [header, ...lines] = raw.trimEnd().split(/\r?\n/);
const stamp = lines.pop()?.match(/^File Creation Time: (\d{2})(\d{2})(\d{4})(\d{2}):(\d{2})\|+$/);
if (!stamp || header !== "Symbol|Security Name|Market Category|Test Issue|Financial Status|Round Lot Size|ETF|NextShares" || lines.length < 4500) {
  throw new Error("Nasdaq dosyası eksik veya şeması değişmiş.");
}
const ids = new Set();
const rows = [];
for (const line of lines) {
  const columns = line.split("|");
  const [symbol, name, , test, , , etf, nextShares] = columns;
  if (columns.length !== 8 || !["Y", "N"].includes(test) || !["Y", "N"].includes(etf) || !name.trim()) throw new Error("Bozuk Nasdaq satırı");
  if (test === "Y" || nextShares === "Y" || /\b(?:warrants?|rights?|units?|notes?|debentures?|bonds?)\b/i.test(name.split(" - ").at(-1)) && etf !== "Y") continue;
  const subtype = etf === "Y" ? "ETF" : /depositary|depository|\bADR\b|\bADS\b/i.test(name) && !/preferred|preference/i.test(name) ? "ADR" : /preferred|preference/i.test(name) ? "İmtiyazlı" : /common|ordinary|capital stock|class [a-z] stock/i.test(name) ? "Adi pay" : null;
  if (!subtype) continue;
  if (!/^[A-Z0-9.]+$/.test(symbol) || ids.has(symbol)) throw new Error("Geçersiz veya mükerrer kod: " + symbol);
  ids.add(symbol);
  rows.push([symbol, name.trim(), subtype]);
}
const current = await read(output).catch((error) => { if (error.code !== "ENOENT") throw error; return null; });
if (rows.length < Math.max(3500, (current?.rows.length ?? 0) * 0.9) || !ids.has("AAPL")) throw new Error("Nasdaq kaynağı kısmi; mevcut katalog korundu.");
const snapshot = { date: stamp[3] + "-" + stamp[1] + "-" + stamp[2], source: url, hash: hash(raw), sourceCount: lines.length, rows };
const counts = Object.groupBy(rows, (row) => row[2]);
console.log(Object.fromEntries(Object.entries(counts).map(([kind, assets]) => [kind, assets.length])));
if (action === "diff") {
  const before = new Map(current?.rows.map((row) => [row[0], JSON.stringify(row)]));
  console.log("Eksik/değişmiş:", rows.filter((row) => before.get(row[0]) !== JSON.stringify(row)).map((row) => row[0]).join(", "));
  console.log("Kaynakta yok:", [...before.keys()].filter((code) => !ids.has(code)).join(", "));
} else if (current?.hash !== snapshot.hash) {
  if (current) await atomicWrite(previous, current);
  await atomicWrite(output, snapshot);
}
