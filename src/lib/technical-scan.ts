export type TechnicalSignal = {
  symbol: string;
  currency: string;
  analysis: { decision: string; rawScore: number; currentPrice: number; currentPriceText?: string; explanation?: string[]; asOf?: string; targetSessionDate?: string; targetCloseText?: string; outcome?: number };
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
