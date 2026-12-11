import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { fetchBistData, type StockData } from "./ai.functions";
import { latestQuoteDay, retainPreviousQuotes } from "./market-feed";
import { useMemo } from "react";

const EMPTY_STOCKS: StockData[] = [];
const EMPTY_SYMBOLS: string[] = [];

export function useBistData(limit = 0, enabled = true) {
  const fetchBist = useServerFn(fetchBistData);
  const client = useQueryClient();
  const queryKey = ["bist-data", limit];
  type Batch = Awaited<ReturnType<typeof fetchBist>>;
  const query = useQuery({
    queryKey,
    enabled,
    queryFn: async () => {
      const result = await fetchBist({ data: { limit } });
      return retainPreviousQuotes(result, client.getQueryData<Batch>(queryKey));
    },
    staleTime: 60_000,
    refetchInterval: 120_000,
    retry: false,
  });
  const stocks = query.data?.stocks ?? EMPTY_STOCKS;
  const unavailableSymbols = query.data?.unavailableSymbols ?? EMPTY_SYMBOLS;
  const latestStocks = useMemo(
    () => query.isError ? EMPTY_STOCKS : latestQuoteDay(stocks, unavailableSymbols),
    [query.isError, stocks, unavailableSymbols],
  );
  return {
    ...query,
    stocks,
    unavailableSymbols,
    latestStocks,
    asOf: stocks.length ? stocks.map((s) => s.asOf).sort()[0] : undefined,
  };
}
