import { execFile, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, afterEach, describe, expect, it } from "vitest";
import {
  findShare,
  resolveStoredShare,
  searchShares,
  type Share,
} from "../catalog";
import { marketRows } from "../market-data";
import { sameStoredShare } from "../storage";

describe("KAP örnekleri ve eski kayıtlar", () => {
  it("Türkçe unvanı, pay gruplarını, eski kodu ve yeni kotasyonu ayrı bulur", () => {
    expect(searchShares("turkiye sinai")[0]?.symbol).toBe("TSKB");
    expect(
      searchShares("Türkiye İş Bankası")
        .map((row) => row.shareClass)
        .sort(),
    ).toEqual(["A", "B", "C", "Kurucu"]);
    expect(searchShares("qnbfb")[0]?.symbol).toBe("QNBTR");
    expect(searchShares("Kozaa")[0]?.symbol).toBe("TRMET");
    expect(resolveStoredShare("KOZAA")).toBeUndefined();
    expect(searchShares("Net Global")[0]?.symbol).toBe("NETGL");
    expect(searchShares("meysu")[0]?.name).toBe(
      "Meysu Gıda Sanayi ve Ticaret A.Ş.",
    );
    expect(searchShares("zrg yo")).toHaveLength(0);
    expect(searchShares("zrgyo")[0]?.symbol).toBe("ZRGYO");
    expect(marketRows([]).find((row) => row.symbol === "MEYSU")?.hasPrice).toBe(
      false,
    );
  });

  it("kopya kayıtları korur, belirsiz geçmiş kodu çözmez, eski katalog geri gelince çözüm geri gelir", () => {
    const sample = {
      watchlist: ["QNBFB", "BILINMEYEN"],
      portfolio: [{ symbol: "QNBFB", lots: 12, avgPrice: 42.75 }],
      alarms: [
        { id: "old-alarm", symbol: "QNBFB", active: true, targetPrice: 75 },
      ],
    };
    const saved = JSON.stringify(sample);
    const qnb = findShare("QNBTR") as Share;
    const reused = {
      ...qnb,
      id: "new-company-new-share",
      symbol: "QNBFB",
      aliases: [],
    };
    const code = structuredClone(sample).portfolio[0].symbol;
    expect(resolveStoredShare(code, [qnb])?.symbol).toBe("QNBTR");
    expect(resolveStoredShare(code, [qnb, reused])).toBeUndefined();
    expect(resolveStoredShare(sample.watchlist[1], [qnb])).toBeUndefined();
    expect(resolveStoredShare(sample.alarms[0].symbol, [qnb])?.id).toBe(qnb.id);
    expect(sameStoredShare("QNBFB", "QNBTR")).toBe(true);
    expect(JSON.stringify(sample)).toBe(saved);
  });
});

describe("katalog yayın kapısı", () => {
  let folder: string;
  let active: string;
  let source: string;
  let reference: string;
  const date = "2026-12-04";
  // Sabit ve ayrı bir örnek transkripsiyon. Hacim eşiği için ek satırlar kurgusal.
  const expected = [
    ["ISATR", "TRAISATR91N6", "A", "Türkiye İş Bankası A.Ş."],
    ["ISBTR", "TRAISBTR91N4", "B", "Türkiye İş Bankası A.Ş."],
    ["ISCTR", "TRAISCTR91N2", "C", "Türkiye İş Bankası A.Ş."],
    ["TSKB", "TRATSKBW91N0", "", "Türkiye Sınai Kalkınma Bankası A.Ş."],
  ];
  const padding = Array.from({ length: 550 }, (_, i) => [
    `FIX${i}`,
    `TRX${String(i).padStart(9, "0")}`,
    "",
    `Test Payı ${i}`,
  ]);
  const sourcePayload = () => ({
    date,
    source: "https://kap.org.tr/",
    rows: [
      {
        symbol: "ISATR",
        id: "TRAISATR91N6",
        shareClass: "A",
        name: "Türkiye İş Bankası A.Ş.",
      },
      {
        symbol: "ISBTR",
        id: "TRAISBTR91N4",
        shareClass: "B",
        name: "Türkiye İş Bankası A.Ş.",
      },
      {
        symbol: "ISCTR",
        id: "TRAISCTR91N2",
        shareClass: "C",
        name: "Türkiye İş Bankası A.Ş.",
      },
      {
        symbol: "TSKB",
        id: "TRATSKBW91N0",
        shareClass: null,
        name: "Türkiye Sınai Kalkınma Bankası A.Ş.",
      },
      ...padding.map(([symbol, id, , name]) => ({
        symbol,
        id,
        name,
        shareClass: null,
      })),
    ].map((row) => ({
      kind: "equity",
      companyId: row.symbol.startsWith("IS") ? "is-bankasi" : row.id,
      market: null,
      sector: null,
      currency: "TRY",
      status: "active",
      yahooSymbol: null,
      ...row,
    })),
  });
  const env = () => ({ ...process.env, STOCKBEAR_CATALOG_PATH: active });
  const run = (...args: string[]) =>
    spawnSync(process.execPath, ["scripts/catalog.mjs", ...args], {
      env: env(),
      encoding: "utf8",
    });
  const sync = () =>
    new Promise<void>((resolve, reject) => {
      execFile(
        process.execPath,
        ["scripts/catalog.mjs", "sync", source, reference],
        { env: env() },
        (error) => (error ? reject(error) : resolve()),
      );
    });
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "stockbear-catalog-"));
    active = join(folder, "catalog.json");
    source = join(folder, "official.json");
    reference = join(folder, "independent.tsv");
    writeFileSync(active, '{"snapshot":null}');
    writeFileSync(source, JSON.stringify(sourcePayload()));
    writeFileSync(
      reference,
      [date, ...[...expected, ...padding].map((row) => row.join("\t"))].join(
        "\n",
      ),
    );
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  it("aynı anda iki yazar, art arda okuma, yarım hazırlık ve geri dönüş", async () => {
    const concurrent = Promise.all([sync(), sync()]);
    let finished = false;
    void concurrent.then(
      () => {
        finished = true;
      },
      () => {
        finished = true;
      },
    );
    while (!finished) {
      const observed = JSON.parse(readFileSync(active, "utf8")).snapshot;
      expect(observed === null || observed.shares.length === 554).toBe(true);
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    await concurrent;
    const complete = readFileSync(active, "utf8");
    expect(JSON.parse(complete).snapshot.shares).toHaveLength(554);
    expect(run("sync", source, reference).status).toBe(0);
    expect(readFileSync(active, "utf8")).toBe(complete);
    writeFileSync(source, '{"rows":[');
    expect(run("sync", source, reference).status).toBe(1);
    expect(readFileSync(active, "utf8")).toBe(complete);
    expect(run("rollback").status).toBe(0);
    expect(JSON.parse(readFileSync(active, "utf8")).snapshot).toBeNull();
  });

  it("çıkarılan kodu ve aynı satır sayısındaki yanlış unvanı adıyla bildirir", () => {
    const missing = sourcePayload();
    missing.rows = missing.rows.filter((row) => row.symbol !== "ISBTR");
    writeFileSync(source, JSON.stringify(missing));
    const diff = run("dry-run", source, reference);
    expect(diff.status).toBe(1);
    expect(JSON.parse(diff.stdout).missing).toEqual(["ISBTR"]);
    const wrong = sourcePayload();
    wrong.rows.find((row) => row.symbol === "TSKB")!.name =
      "Türk Ekonomi Bankası";
    writeFileSync(source, JSON.stringify(wrong));
    const mismatch = run("dry-run", source, reference);
    expect(mismatch.status).toBe(1);
    const report = JSON.parse(mismatch.stdout);
    expect(report.listed).toBe(report.expected);
    expect(report.mismatched[0]).toMatchObject({ symbol: "TSKB" });
    expect(JSON.parse(readFileSync(active, "utf8")).snapshot).toBeNull();
  });

  it("boş ve mükerrer kaynakları reddeder", () => {
    const duplicate = sourcePayload();
    for (const rows of [[], [...duplicate.rows, duplicate.rows[0]]]) {
      writeFileSync(source, JSON.stringify({ ...duplicate, rows }));
      expect(run("sync", source, reference).status).toBe(1);
    }
    expect(JSON.parse(readFileSync(active, "utf8")).snapshot).toBeNull();
  });

  it("süreç yayın anında ölürse sonraki yazar sağlam sürümü yayımlar", () => {
    const preload = join(folder, "interrupt.cjs");
    writeFileSync(
      preload,
      `
      const fs = require("node:fs");
      const rename = fs.renameSync;
      fs.renameSync = (from, to) => {
        if (to === process.env.STOCKBEAR_CATALOG_PATH) process.kill(process.pid, "SIGKILL");
        return rename(from, to);
      };
      require("node:module").syncBuiltinESMExports();
    `,
    );
    const interrupted = spawnSync(
      process.execPath,
      ["scripts/catalog.mjs", "sync", source, reference],
      { env: { ...env(), NODE_OPTIONS: `--require=${preload}` } },
    );
    expect(interrupted.status).not.toBe(0);
    expect(JSON.parse(readFileSync(active, "utf8")).snapshot).toBeNull();
    expect(run("sync", source, reference).status).toBe(0);
    expect(
      JSON.parse(readFileSync(active, "utf8")).snapshot.shares,
    ).toHaveLength(554);
  });
});
