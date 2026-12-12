import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { z } from "zod";

const text = z.string().trim().min(1);
const code = z.string().regex(/^[A-Z][A-Z0-9]{1,9}$/);
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const time = Date.parse(value);
    return (
      Number.isFinite(time) && new Date(time).toISOString().startsWith(value)
    );
  });
const isin = z.string().regex(/^[A-Z]{2}[A-Z0-9]{9}\d$/);
const sourceSchema = z
  .object({
    date,
    source: z
      .string()
      .url()
      .refine((url) => {
        const host = new URL(url);
        return (
          host.protocol === "https:" &&
          !host.username &&
          !host.password &&
          !host.search &&
          /(^|\.)(borsaistanbul\.com|kap\.org\.tr)$/.test(host.hostname)
        );
      }),
    rows: z
      .array(
        z
          .object({
            kind: z.enum([
              "equity",
              "etf",
              "warrant",
              "certificate",
              "derivative",
            ]),
            id: isin,
            companyId: text,
            symbol: code,
            name: text,
            shareClass: text.nullable(),
            market: text.nullable(),
            sector: text.nullable(),
            currency: z.string().regex(/^[A-Z]{3}$/),
            status: z.enum(["active", "suspended", "delisted"]),
            yahooSymbol: z
              .string()
              .regex(/^[A-Z][A-Z0-9]{1,9}\.IS$/)
              .nullable(),
            aliases: z
              .array(
                z.object({ symbol: code, from: date.nullable(), until: date }),
              )
              .default([]),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();
const digest = (buffer) => createHash("sha256").update(buffer).digest("hex");
const title = (value) =>
  value.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleUpperCase("tr");
const listed = ({ status }) => status !== "delisted";

// Independent input: transcribe/export instrument rows from the official source separately.
// Keep the file date on its own line and use TAB-separated code, ISIN, class and full title.
function readReference(buffer) {
  const [asOf, ...lines] = buffer
    .toString("utf8")
    .replace(/^\uFEFF/, "")
    .trimEnd()
    .split(/\r?\n/);
  const rows = lines.map((line) => {
    const fields = line.split("\t");
    const [symbol, id, shareClass, name] = z
      .tuple([code, isin, z.string(), text])
      .parse(fields);
    return { symbol, id, shareClass: shareClass || null, name };
  });
  if (
    !rows.length ||
    new Set(rows.map((row) => row.symbol)).size !== rows.length ||
    new Set(rows.map((row) => row.id)).size !== rows.length
  ) {
    throw new Error("Bağımsız referans boş veya yinelenen satır içeriyor");
  }
  return { date: date.parse(asOf), rows };
}

function coverage(shares, reference) {
  const expected = new Map(reference.rows.map((row) => [row.symbol, row]));
  const actual = new Map(shares.filter(listed).map((row) => [row.symbol, row]));
  const missing = [...expected.keys()].filter((symbol) => !actual.has(symbol));
  const extra = [...actual.keys()].filter((symbol) => !expected.has(symbol));
  const mismatched = [...expected.values()].flatMap((row) => {
    const found = actual.get(row.symbol);
    if (
      !found ||
      (found.id === row.id &&
        found.shareClass === row.shareClass &&
        title(found.name) === title(row.name))
    )
      return [];
    return [
      {
        symbol: row.symbol,
        expected: row,
        actual: {
          id: found.id,
          name: found.name,
          shareClass: found.shareClass,
        },
      },
    ];
  });
  const duplicateIds = shares
    .map((row) => row.id)
    .filter((id, i, ids) => ids.indexOf(id) !== i);
  return {
    referenceDate: reference.date,
    expected: expected.size,
    listed: actual.size,
    matched: expected.size - missing.length - mismatched.length,
    missing,
    extra,
    mismatched,
    duplicateIds,
    unmappedProvider: [...actual.values()]
      .filter((row) => !row.yahooSymbol)
      .map((row) => row.symbol),
    noPrice: null,
    insufficientHistory: null,
  };
}

function assertCoverage(report) {
  if (
    report.missing.length ||
    report.extra.length ||
    report.mismatched.length ||
    report.duplicateIds.length
  ) {
    throw new Error("Bağımsız referansla katalog uyuşmuyor");
  }
}

function publish(path, content) {
  const scratch = mkdtempSync(join(dirname(path), ".catalog-stage-"));
  const staged = join(scratch, "snapshot.json");
  const payload = JSON.stringify(content, null, 2) + "\n";
  writeFileSync(staged, payload, { flush: true });
  JSON.parse(readFileSync(staged, "utf8"));
  renameSync(staged, path);
  rmdirSync(scratch);
}

function archive(path, active) {
  if (!active.snapshot) return;
  const folder = `${path}.history`;
  mkdirSync(folder, { recursive: true });
  const { date, hash, referenceHash } = active.snapshot;
  publish(join(folder, `${date}-${hash}-${referenceHash}.json`), active);
}

function run([action, inputFile, referenceFile, extra], path) {
  const active = JSON.parse(readFileSync(path, "utf8"));
  const previous = active.snapshot;
  if (action === "rollback" && !inputFile) {
    const backup = JSON.parse(readFileSync(`${path}.previous`, "utf8"));
    archive(path, active);
    publish(path, backup);
    return;
  }
  if (action === "diff" && inputFile && !referenceFile) {
    const raw = readFileSync(inputFile);
    const reference = readReference(raw);
    if (!previous) throw new Error("Henüz doğrulanmış aktif anlık görüntü yok");
    const report = coverage(previous.shares, reference);
    console.log(
      JSON.stringify(
        {
          ...report,
          referenceHash: digest(raw),
          snapshotDate: previous.date,
          sourceHash: previous.hash,
        },
        null,
        2,
      ),
    );
    if (previous.date !== reference.date)
      throw new Error("Anlık görüntü ile referans tarihi farklı");
    assertCoverage(report);
    return;
  }
  if (
    !["dry-run", "sync"].includes(action) ||
    !inputFile ||
    !referenceFile ||
    extra
  ) {
    throw new Error(
      "catalog.mjs dry-run|sync <resmi-aktarim.json> <bagimsiz-referans.tsv> / diff <referans.tsv> / rollback",
    );
  }
  const raw = readFileSync(inputFile);
  const source = sourceSchema.parse(JSON.parse(raw));
  const referenceRaw = readFileSync(referenceFile);
  const reference = readReference(referenceRaw);
  if (reference.date !== source.date)
    throw new Error("Kaynak ile bağımsız referans tarihi farklı");
  const hash = digest(raw);
  const referenceHash = digest(referenceRaw);
  if (
    previous &&
    (source.date < previous.date ||
      (source.date === previous.date && hash !== previous.hash))
  ) {
    throw new Error("Eski tarihli veya aynı tarihli farklı kaynak");
  }
  const oldById = new Map((previous?.shares ?? []).map((row) => [row.id, row]));
  const shares = source.rows
    .filter((row) => row.kind === "equity")
    .map(({ kind, ...row }) => {
      const old = oldById.get(row.id);
      const aliases = [
        ...new Map(
          [...(old?.aliases ?? []), ...row.aliases].map((alias) => [
            JSON.stringify(alias),
            alias,
          ]),
        ).values(),
      ];
      if (
        aliases.some(
          (alias) =>
            alias.until > source.date ||
            (alias.from && alias.from > alias.until),
        )
      ) {
        throw new Error(`Geçersiz tarihli eski kod: ${row.symbol}`);
      }
      if (
        old &&
        (old.companyId !== row.companyId ||
          (old.symbol !== row.symbol &&
            !row.aliases.some((alias) => alias.symbol === old.symbol)))
      ) {
        throw new Error(`Kimlik veya kod geçmişi uyuşmazlığı: ${row.symbol}`);
      }
      return { ...row, aliases, firstSeen: old?.firstSeen ?? source.date };
    });
  const ids = new Set(shares.map((row) => row.id));
  for (const old of oldById.values()) {
    if (ids.has(old.id)) continue;
    if (listed(old))
      throw new Error(`Kaynakta durum kararı olmayan pay: ${old.symbol}`);
    shares.push(old);
  }
  const listedCount = shares.filter(listed).length;
  if (!previous && listedCount < 550) {
    throw new Error("İlk tam evren için pay sayısı şüpheli derecede düşük");
  }
  if (
    !listedCount ||
    (previous && listedCount < previous.shares.filter(listed).length * 0.95)
  ) {
    throw new Error("Boş veya şüpheli derecede küçülen pay evreni");
  }
  if (
    new Set(shares.filter(listed).map((row) => row.symbol)).size !== listedCount
  ) {
    throw new Error("Yinelenen işlem kodu");
  }
  const changes = shares.flatMap((after) => {
    const before = oldById.get(after.id) ?? null;
    return JSON.stringify(before) === JSON.stringify(after)
      ? []
      : [{ id: after.id, before, after }];
  });
  const report = coverage(shares, reference);
  console.log(
    JSON.stringify(
      {
        ...report,
        source: source.source,
        hash,
        referenceHash,
        changedCodes: changes.map(({ after }) => after.symbol),
      },
      null,
      2,
    ),
  );
  assertCoverage(report);
  if (
    action === "sync" &&
    (previous?.hash !== hash || previous.referenceHash !== referenceHash)
  ) {
    archive(path, active);
    publish(`${path}.previous`, active);
    publish(path, {
      snapshot: {
        source: source.source,
        date: source.date,
        hash,
        referenceHash,
        shares,
        changes,
      },
    });
  }
}

const path = resolve(
  process.env.STOCKBEAR_CATALOG_PATH ?? "src/lib/catalog-active.json",
);
const [action, ...args] = process.argv.slice(2);
try {
  if (action === "sync" || action === "rollback") {
    const { DatabaseSync } = await import("node:sqlite");
    // All writers take a SQLite reserved lock before reading the active
    // snapshot. The OS releases it on process exit, including forced exit.
    // Keep this sidecar on disk so all writers always lock the same file.
    const lockPath = join(
      realpathSync(dirname(path)),
      basename(path) + ".lock.sqlite",
    );
    const lock = new DatabaseSync(lockPath, { timeout: 30_000 });
    try {
      lock.exec("BEGIN IMMEDIATE");
      run([action, ...args], path);
    } finally {
      lock.close();
    }
  } else {
    run([action, ...args], path);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
