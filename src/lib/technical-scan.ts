import type { Asset } from "./asset-catalog";

export type CatalogSignalResult<T> = { asset: Asset } & (
  | { status: "ready"; signal: T }
  | { status: "unsupported" | "unavailable" | "insufficient" }
);

export async function scanCatalogRows<T>(
  rows: readonly Asset[],
  load: (asset: Asset) => Promise<CatalogSignalResult<T>>,
) {
  const results: CatalogSignalResult<T>[] = [];
  // The provider adapter bounds each request. Keep page concurrency bounded,
  // and retain every candidate so it can be revisited after a partial error.
  for (let i = 0; i < rows.length; i += 4) {
    results.push(...await Promise.all(rows.slice(i, i + 4).map(async (asset) => {
      try { return await load(asset); }
      catch { return { asset, status: "unavailable" } as const; }
    })));
  }
  return results;
}

export type TechnicalSignal = {
  symbol: string;
  currency: string;
  analysis: { decision: string; rawScore: number; currentPrice: number };
};
export async function scanPage(
  universe: string[],
  load: (symbol: string) => Promise<TechnicalSignal | null>,
  offset = 0,
  limit = 20,
  budgetMs = 20_000,
) {
  const requested = universe.slice(offset, offset + limit);
  const items: TechnicalSignal[] = [];
  const failedSymbols: string[] = [];
  const skippedSymbols: string[] = [];
  let loadedCount = 0;
  const deadline = Date.now() + budgetMs;
  for (let i = 0; i < requested.length; i += 10) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      skippedSymbols.push(...requested.slice(i));
      break;
    }
    const batch = requested.slice(i, i + 10);
    const results = await Promise.allSettled(
      batch.map(async (symbol) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          return await Promise.race([
            load(symbol),
            new Promise<never>((_, reject) => {
              timer = setTimeout(
                () => reject(new Error("Tarama süresi doldu.")),
                remaining,
              );
            }),
          ]);
        } finally {
          clearTimeout(timer);
        }
      }),
    );
    results.forEach((r, index) => {
      if (r.status === "rejected") failedSymbols.push(batch[index]);
      else {
        loadedCount++;
        if (r.value) items.push(r.value);
      }
    });
  }
  items.sort((a, b) => b.analysis.rawScore - a.analysis.rawScore);
  return {
    items,
    offset,
    requestedSymbols: requested,
    requestedCount: requested.length,
    loadedCount,
    failedSymbols,
    skippedSymbols,
    universeCount: universe.length,
    nextOffset:
      offset + requested.length < universe.length
        ? offset + requested.length
        : null,
    fetchedAt: new Date().toISOString(),
    source: "Yahoo Finance",
  };
}
