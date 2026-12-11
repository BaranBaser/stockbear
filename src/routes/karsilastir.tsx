import { sessionReturn } from "@/lib/returns";
import { MarketDataStatus } from "@/components/MarketDataStatus";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, useMemo, useCallback } from "react";
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Legend,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Plus, X, RefreshCw } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { AppShell, PageHeader } from "@/components/AppShell";
import { SharePicker } from "@/components/SharePicker";
import { CatalogComparison } from "@/components/CatalogComparison";
import { fetchStockHistory } from "@/lib/ai.functions";
import { calcADX, calcRSI, calcVolatility, runSimpleTechnicalEngine } from "@/lib/ml.engine";
import { stocks } from "@/lib/market-data";
import { useLivePrice } from "@/lib/useLivePrice";

export const Route = createFileRoute("/karsilastir")({
  validateSearch: (search: Record<string, unknown>): { assets?: string[] } => ({
    assets: Array.isArray(search.assets) ? [...new Set(search.assets.filter((value): value is string => typeof value === "string" && value.length <= 160))].slice(0, 4) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Karşılaştırmalı Analiz — stockbear" },
      { name: "description", content: "2-4 hisseyi yan yana karşılaştırın." },
      { property: "og:title", content: "Karşılaştırmalı Analiz — stockbear" },
    ],
  }),
  component: ComparisonRoute,
});

function ComparisonRoute() {
  const { assets } = Route.useSearch();
  const navigate = Route.useNavigate();
  return assets ? <CatalogComparison ids={assets} onChange={(next) => void navigate({ search: { assets: next } })}
    onExit={() => void navigate({ search: {} })} /> : <KarsilastirPage />;
}

const COLORS = ["#3b82f6", "#ef4444", "#22c55e", "#f59e0b"];

function StockRow({
  symbol,
  index,
  history,
}: {
  symbol: string;
  index: number;
  history: Array<{ close: number; high: number; low: number; volume: number | null }>;
}) {
  const quote = useLivePrice(symbol);
  const { price, changePercent, hasData } = quote;

  const analysis = useMemo(() => {
    if (history.length < 50) return null;
    return runSimpleTechnicalEngine(history, symbol);
  }, [history, symbol]);

  const returns = useMemo(
    () => ({
      daily: sessionReturn(history, 1),
      weekly: sessionReturn(history, 5),
      monthly: sessionReturn(history, 21),
    }),
    [history],
  );
  const formatReturn = (value: number | null) =>
    value === null
      ? "Hesaplanamıyor"
      : `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;

  const stockName = stocks.find((s) => s.symbol === symbol)?.name || symbol;

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <MarketDataStatus {...quote} onRetry={() => quote.refetch()} />
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs text-muted-foreground">{stockName}</div>
          <div className="text-xl font-bold">
            {hasData ? `${price.toFixed(2)} TL` : "Fiyat alınamadı"}
          </div>
          <div
            className={`text-sm font-medium ${
              changePercent >= 0
                ? "text-[color:var(--success)]"
                : "text-destructive"
            }`}
          >
            {changePercent >= 0 ? "+" : ""}
            {hasData ? `${changePercent.toFixed(2)}%` : "—"}
          </div>
        </div>
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center text-white text-lg font-bold"
          style={{ backgroundColor: COLORS[index] }}
        >
          {symbol.charAt(0)}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="p-2 rounded-lg bg-secondary/40">
          <div className="text-[10px] text-muted-foreground">1 işlem günü</div>
          <div
            className={`text-xs font-semibold ${
              (returns.daily ?? 0) >= 0
                ? "text-[color:var(--success)]"
                : "text-destructive"
            }`}
          >
            {formatReturn(returns.daily)}
          </div>
        </div>
        <div className="p-2 rounded-lg bg-secondary/40">
          <div className="text-[10px] text-muted-foreground">5 işlem günü</div>
          <div
            className={`text-xs font-semibold ${
              (returns.weekly ?? 0) >= 0
                ? "text-[color:var(--success)]"
                : "text-destructive"
            }`}
          >
            {formatReturn(returns.weekly)}
          </div>
        </div>
        <div className="p-2 rounded-lg bg-secondary/40">
          <div className="text-[10px] text-muted-foreground">21 işlem günü</div>
          <div
            className={`text-xs font-semibold ${
              (returns.monthly ?? 0) >= 0
                ? "text-[color:var(--success)]"
                : "text-destructive"
            }`}
          >
            {formatReturn(returns.monthly)}
          </div>
        </div>
      </div>
      {analysis && (
        <div className="text-xs text-center px-3 py-1.5 rounded-lg bg-secondary/60 font-medium">
          {analysis.decision === "AL"
            ? "🟢 AL"
            : analysis.decision === "SAT"
              ? "🔴 SAT"
              : "🟡 BEKLE"}{" "}
          — {analysis.rawScore} puan
        </div>
      )}
    </div>
  );
}

function KarsilastirPage() {
  const navigate = Route.useNavigate();
  const [symbols, setSymbols] = useState<string[]>(["THYAO", "ASELS", "GARAN"]);
  const [newSymbol, setNewSymbol] = useState("");

  const addSymbol = () => {
    const s = newSymbol.toUpperCase();
    if (s && !symbols.includes(s) && symbols.length < 4) {
      setSymbols([...symbols, s]);
      setNewSymbol("");
    }
  };

  const removeSymbol = (s: string) => {
    setSymbols(symbols.filter((x) => x !== s));
  };

  const fetchHistory = useServerFn(fetchStockHistory);

  const queryFn = useCallback(
    async (s: string) => {
      try {
        const r = await fetchHistory({ data: { symbol: s, range: "6mo" } });
        return r ?? [];
      } catch (e) {
        console.warn("fetchComparisonHistory error:", e);
        return [];
      }
    },
    [fetchHistory],
  );

  const { data: hist0 = [], isLoading: loading0 } = useQuery({
    queryKey: ["stock-history", symbols[0], "6mo"],
    queryFn: () => queryFn(symbols[0]),
    staleTime: 300_000,
    throwOnError: false,
    enabled: symbols.length > 0,
  });
  const { data: hist1 = [], isLoading: loading1 } = useQuery({
    queryKey: ["stock-history", symbols[1], "6mo"],
    queryFn: () => queryFn(symbols[1]),
    staleTime: 300_000,
    throwOnError: false,
    enabled: symbols.length > 1,
  });
  const { data: hist2 = [], isLoading: loading2 } = useQuery({
    queryKey: ["stock-history", symbols[2], "6mo"],
    queryFn: () => queryFn(symbols[2]),
    staleTime: 300_000,
    throwOnError: false,
    enabled: symbols.length > 2,
  });
  const { data: hist3 = [], isLoading: loading3 } = useQuery({
    queryKey: ["stock-history", symbols[3], "6mo"],
    queryFn: () => queryFn(symbols[3]),
    staleTime: 300_000,
    throwOnError: false,
    enabled: symbols.length > 3,
  });
  const allHistories = [hist0, hist1, hist2, hist3];
  const histories = allHistories.slice(0, symbols.length);
  const historiesLoading = [loading0, loading1, loading2, loading3]
    .slice(0, symbols.length)
    .some(Boolean);

  const radarData = useMemo(() => {
    const metrics = [
      "Getiri puanı (21 seans)",
      "Volatilite puanı",
      "RSI (14)",
      "Hacim",
      "ADX (14)",
    ];
    return metrics.map((metric) => {
      const entry: Record<string, string | null> = { metric };
      symbols.forEach((s, i) => {
        const h = histories[i];
        if (h.length < 2) {
          entry[s] = null;
          return;
        }
        const closes = h.map((p: { close: number }) => p.close);
        switch (metric) {
          case "Getiri puanı (21 seans)": {
            const value = sessionReturn(h, 21);
            entry[s] = value === null ? null : Math.max(0, Math.min(100, value + 50)).toFixed(0);
            break;
          }
          case "Volatilite puanı":
            entry[s] = h.length < 3 ? null : Math.min(100, calcVolatility(closes) * 2).toFixed(0);
            break;
          case "RSI (14)":
            entry[s] = calcRSI(closes)?.toFixed(0) ?? null;
            break;
          case "Hacim": {
            const volumes = h.flatMap(({ volume }) => volume === null ? [] : [volume]);
            if (volumes.length !== h.length) {
              entry[s] = null;
              break;
            }
            const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length;
            const maxVolume = Math.max(...volumes);
            entry[s] = Math.min(
              100,
              maxVolume === 0 ? 0 : Math.round((avgVolume / maxVolume) * 100),
            ).toFixed(0);
            break;
          }
          case "ADX (14)":
            entry[s] = h.length < 29 ? null : calcADX(closes, h.map(({ high }) => high), h.map(({ low }) => low)).toFixed(0);
            break;
        }
      });
      return entry;
    });
  }, [symbols, histories]);

  return (
    <AppShell>
      <PageHeader
        title="Karşılaştırmalı Analiz"
        subtitle="2-4 hisseyi karşılaştırın"
      />

      <div className="flex flex-wrap gap-2 items-center">
        {symbols.map((s) => (
          <div
            key={s}
            className="flex items-center gap-1.5 bg-primary/10 text-primary px-3 py-1.5 rounded-lg text-sm font-medium"
          >
            {s}
            {symbols.length > 2 && (
              <button
                onClick={() => removeSymbol(s)}
                className="hover:text-destructive"
                aria-label={`${s} hissesini karşılaştırmadan kaldır`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
        {symbols.length < 4 && <SharePicker label="Karşılaştırmaya yatırım aracı ekle" onAsset={(asset) => {
          if (asset.kind !== "bist_pay") void navigate({ search: { assets: [asset.id] } });
          else setSymbols((current) => current.length < 4 && !current.includes(asset.symbol) ? [...current, asset.symbol] : current);
        }} />}
        <button type="button" className="rounded-lg border border-border px-3 py-2 text-sm"
          onClick={() => void navigate({ search: { assets: [] } })}>Çoklu varlık karşılaştırması</button>
        {symbols.length < 4 && (
          <div className="flex gap-1">
            <input
              value={newSymbol}
              onChange={(e) => setNewSymbol(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addSymbol()}
              placeholder="Hisse kodu"
              className="w-28 bg-secondary/60 border border-border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-primary/40"
            />
            <button
              onClick={addSymbol}
              aria-label="Hisse ekle"
              className="bg-primary text-primary-foreground px-3 py-1.5 rounded-lg text-sm hover:bg-primary/90"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {historiesLoading && (
          <div className="col-span-full text-center py-8 text-muted-foreground text-sm">
            <RefreshCw className="w-5 h-5 animate-spin inline-block mr-2" />
            Veriler yükleniyor...
          </div>
        )}
        {symbols.map((s, i) => (
          <StockRow key={s} symbol={s} index={i} history={histories[i] || []} />
        ))}
      </div>

      <div className="rounded-xl bg-card border border-border p-6">
        <h3 className="text-lg font-semibold mb-4">Radar Karşılaştırma</h3>
        <ResponsiveContainer width="100%" height={400}>
          <RadarChart data={radarData}>
            <PolarGrid stroke="#334155" />
            <PolarAngleAxis
              dataKey="metric"
              tick={{ fill: "#94a3b8", fontSize: 12 }}
            />
            <PolarRadiusAxis
              tick={{ fill: "#64748b", fontSize: 10 }}
              domain={[0, 100]}
            />
            {symbols.map((s, i) => (
              <Radar
                key={s}
                name={s}
                dataKey={s}
                stroke={COLORS[i]}
                fill={COLORS[i]}
                fillOpacity={0.15}
                strokeWidth={2}
              />
            ))}
            <Tooltip />
            <Legend />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      <p className="text-xs text-muted-foreground">
        Getiri ve volatilite radar için 0–100 puana dönüştürülür. Volatilite
        puanı yıllık yüzde değerin iki katıdır ve 100 ile sınırlanır. RSI ve
        ADX kendi ölçeklerini korur. Eksik gözlem puan üretmez.
      </p>
      <div className="rounded-xl bg-card border border-border overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left p-3 text-muted-foreground font-medium">
                Metrik
              </th>
              {symbols.map((s) => (
                <th
                  key={s}
                  className="text-right p-3 text-muted-foreground font-medium"
                >
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {radarData.map((row) => (
              <tr
                key={row.metric}
                className="border-b border-border/50 hover:bg-secondary/30"
              >
                <td className="p-3 font-medium">{row.metric}</td>
                {symbols.map((s) => (
                  <td key={s} className="p-3 text-right">
                    {row[s] ?? "Hesaplanamıyor"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
