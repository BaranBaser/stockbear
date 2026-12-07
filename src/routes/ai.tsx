import { createFileRoute } from "@tanstack/react-router";
import { AppShell, PageHeader } from "@/components/AppShell";
import { SharePicker } from "@/components/SharePicker";
import { CatalogAiPage } from "@/components/CatalogAiPage";
import { AiAnalysisTable } from "@/components/AiAnalysisTable";
import {
  fetchSingleAiAnalysis,
  fetchStockHistory,
  fetchKronosPrediction,
} from "@/lib/ai.functions";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { TrendingUp } from "lucide-react";
import { stocks } from "@/lib/market-data";
import { BIST_SYMBOLS, GLOBAL_SYMBOLS } from "@/lib/ai.functions";
import { AiAnalysisResult } from "@/components/AiAnalysisResult";
import { runWalkForwardBacktest } from "@/lib/backtest";
import { readAssetHistory } from "@/lib/asset-catalog.functions";
import { assetSessionsPerYear, type Asset } from "@/lib/asset-catalog";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

function BacktestSection({ symbol, asset }: { symbol: string; asset?: Asset }) {
  const fetchHistory = useServerFn(fetchStockHistory);
  const fetchCatalogHistory = useServerFn(readAssetHistory);
  const {
    data: historyData,
    isLoading: historyLoading,
    isError: historyError,
    refetch: refreshHistory,
  } = useQuery({
    queryKey: ["backtest-history", asset?.id ?? symbol],
    queryFn: async () => {
      if (!asset) return fetchHistory({ data: { symbol, range: "1y" } });
      const history = await fetchCatalogHistory({ data: { id: asset.id, range: "1y" } });
      if (history.status !== "ready") throw new Error("Geçmiş fiyat verisi alınamadı.");
      return history.points;
    },
    staleTime: 300_000,
    retry: false,
  });
  const {
    data: result,
    isLoading: engineLoading,
    isError: engineError,
    refetch: refreshBacktest,
  } = useQuery({
    queryKey: ["backtest-walkforward", asset?.id ?? symbol, historyData],
    queryFn: () => runWalkForwardBacktest(historyData!, symbol, undefined, asset?.currency
      ? { currency: asset.currency, sessionsPerYear: assetSessionsPerYear(asset) }
      : undefined),
    enabled: !!historyData && historyData.length >= 56,
    staleTime: 300_000,
    retry: false,
  });
  const chartData = useMemo(
    () =>
      result?.points.map((point) => ({
        date: new Date(point.date).toLocaleDateString("tr-TR", {
          month: "short",
          day: "numeric",
          timeZone: "Europe/Istanbul",
        }),
        actual: point.actualAtHorizon,
        predicted: point.predicted,
      })) ?? [],
    [result],
  );
  const loading = historyLoading || engineLoading;
  return (
    <div className="bg-card border border-border p-5 rounded-xl shadow-sm">
      <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
        <TrendingUp className="w-5 h-5 text-primary" /> Geçmiş Veride Tahmin
        Testi
      </h2>
      <p className="text-xs text-muted-foreground mb-4">
        Her tahminde yalnızca o tarihe kadar bilinen mumlar kullanılır. 5 işlem
        gününü kapsayan, çakışmayan dönemlerde yükseliş tahmininde ertesi seans
        açılışında alım; diğer durumda nakitte bekleme varsayılır. Sonuçlar
        komisyon, kayma, vergi ve temettü öncesidir.
      </p>
      {loading ? (
        <p className="text-sm text-muted-foreground animate-pulse">
          Geçmiş tahminler hesaplanıyor…
        </p>
      ) : historyError || engineError ? (
        <div role="alert" className="text-sm text-destructive">
          Backtest hesaplanamadı.{" "}
          <button
            className="underline"
            onClick={() =>
              historyError ? refreshHistory() : refreshBacktest()
            }
          >
            Tekrar dene
          </button>
        </div>
      ) : !result ? (
        <p className="text-sm text-muted-foreground">
          En az 56 geçerli günlük mum gerekir.
        </p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground mb-3">
            {result.points.length} test dönemi · {result.trades} alım ·{" "}
            {new Date(result.startDate).toLocaleDateString("tr-TR")} –{" "}
            {new Date(result.endDate).toLocaleDateString("tr-TR")}. Grafikte
            tahminler hedef günün gerçek fiyatıyla eşleştirilir.
          </p>
          <div className="h-[300px] mb-6">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11 }}
                  interval="preserveStartEnd"
                />
                <YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
                <Tooltip
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                  }}
                />
                <Legend />
                <Line
                  type="linear"
                  dataKey="actual"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={false}
                  name="Hedef Gün Kapanışı"
                />
                <Line
                  type="linear"
                  dataKey="predicted"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                  strokeDasharray="5 5"
                  name="5 İşlem Günü Tahmini"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Yön doğruluğu", value: result.directionAccuracy },
              {
                label: "Ortalama mutlak yüzde hata (MAPE)",
                value: result.mape,
              },
              {
                label: "Strateji getirisi (masraf öncesi)",
                value: result.strategyReturn,
              },
              {
                label: "Aynı dönemde al-tut getirisi",
                value: result.buyHoldReturn,
              },
            ].map((metric) => (
              <div
                key={metric.label}
                className="rounded-lg border border-border bg-secondary/40 p-4"
              >
                <div className="text-xs text-muted-foreground">
                  {metric.label}
                </div>
                <div className="text-xl font-bold mt-1">
                  {metric.value.toFixed(2)}%
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export const Route = createFileRoute("/ai")({
  validateSearch: (search: Record<string, unknown>): { asset?: string } => ({
    asset: typeof search.asset === "string" && search.asset.length <= 160 ? search.asset : undefined,
  }),
  head: () => ({
    meta: [
      { title: "AI Karar Motoru — stockbear" },
      {
        name: "description",
        content:
          "Makine öğrenmesi ile hisse analizi, fiyat tahmini ve alım-satım sinyalleri.",
      },
      { property: "og:title", content: "AI Karar Motoru — stockbear" },
      {
        property: "og:description",
        content:
          "Makine öğrenmesi ile hisse analizi, fiyat tahmini ve alım-satım sinyalleri.",
      },
    ],
  }),
  component: AIRoute,
});

function AIRoute() {
  const { asset } = Route.useSearch();
  const navigate = Route.useNavigate();
  return asset ? <CatalogAiPage key={asset} id={asset}
    renderBacktest={(selection) => <BacktestSection symbol={selection.symbol} asset={selection} />}
    onSelect={(selection) =>
    void navigate({ search: { asset: selection.id } })
  } /> : <AIEnginePage />;
}

function AIEnginePage() {
  const navigate = Route.useNavigate();
  const [selectedSymbol, setSelectedSymbol] = useState("THYAO");
  const [shareCount, setShareCount] = useState(1);
  const [kronosDays, setKronosDays] = useState(14);
  const fetchAi = useServerFn(fetchSingleAiAnalysis);
  const fetchKronos = useServerFn(fetchKronosPrediction);

  const {
    data: aiData,
    isLoading,
    isError: analysisError,
    refetch: refreshAnalysis,
  } = useQuery({
    queryKey: ["ai-analysis", selectedSymbol],
    queryFn: async () => {
      return fetchAi({ data: { symbol: selectedSymbol } });
    },
    staleTime: 5 * 60 * 1000,
  });

  const {
    data: kronosData,
    isLoading: kronosLoading,
    error: kronosError,
  } = useQuery({
    queryKey: ["kronos-analysis", selectedSymbol, kronosDays],
    queryFn: async () => {
      try {
        const res = await fetchKronos({
          data: { symbol: selectedSymbol, predDays: kronosDays },
        });
        if (res.error) throw new Error(res.error);
        return res.predictions;
      } catch (e) {
        console.warn("fetchKronos error:", e);
        throw e;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  // Combine popular stocks with all available symbols so nothing is missing
  const allSymbols = Array.from(
    new Set([
      ...stocks.map((s) => s.symbol),
      ...BIST_SYMBOLS,
      ...GLOBAL_SYMBOLS,
    ]),
  ).sort();

  // Helper to get name
  const getSymbolName = (sym: string) => {
    const s = stocks.find((x) => x.symbol === sym);
    return s ? `${sym} - ${s.name}` : sym;
  };

  return (
    <AppShell>
      <PageHeader
        title="AI Karar Motoru"
        subtitle="Geçmiş fiyat verisine dayalı deneysel tahminler ve aynı dönem için karşılaştırmalı backtest sonuçları."
      />

      <div className="flex flex-col gap-6">
        <AiAnalysisTable />
        {/* HİSSE SEÇİMİ VE ZAMAN DİLİMİ */}
        <div className="bg-card border border-border p-5 rounded-xl flex flex-col md:flex-row gap-6 md:items-end">
          <div className="flex-1">
            <label className="text-sm font-semibold mb-2 block text-muted-foreground">
              Analiz Edilecek Hisse / Fon Seçin:
            </label>
            <SharePicker label="AI için yatırım aracı ara" onAsset={(asset) => {
              if (asset.kind === "bist_pay") setSelectedSymbol(asset.symbol);
              else void navigate({ search: { asset: asset.id } });
            }} />
            <select
              className="w-full bg-secondary border border-border rounded-lg px-4 py-3 text-lg font-bold focus:outline-none focus:border-primary/60 transition-colors cursor-pointer"
              value={selectedSymbol}
              onChange={(e) => setSelectedSymbol(e.target.value)}
            >
              {allSymbols.map((sym) => (
                <option key={sym} value={sym}>
                  {getSymbolName(sym)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className="text-sm font-semibold mb-2 block text-muted-foreground flex justify-between items-center">
              <span>Portföydeki Hisse / Fon Adedi:</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="1"
                  className="w-24 bg-background border border-border rounded px-3 py-1 text-right font-bold focus:outline-none focus:border-primary/60 transition-colors"
                  value={shareCount}
                  onChange={(e) =>
                    setShareCount(Math.max(1, parseInt(e.target.value) || 1))
                  }
                />
                <span className="text-primary font-bold">Adet</span>
              </div>
            </label>
            <input
              type="range"
              min="1"
              max="5000"
              step="1"
              value={shareCount}
              onChange={(e) => setShareCount(parseInt(e.target.value))}
              className="w-full h-2 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary mt-3"
            />
            <div className="text-xs text-muted-foreground mt-3">
              Tüm olası kâr/zarar ve projeksiyonlar elinizdeki bu adede göre
              hesaplanır.
            </div>
          </div>
        </div>

        {/* ANALİZ SONUÇLARI */}
        {analysisError && (
          <p role="alert" className="text-sm text-destructive">
            Analiz verisi alınamadı veya yeterli geçerli mum bulunamadı.{" "}
            <button className="underline" onClick={() => refreshAnalysis()}>
              Tekrar dene
            </button>
          </p>
        )}
        <AiAnalysisResult
          analysis={aiData?.analysis || null}
          shareCount={shareCount}
          isLoading={isLoading}
          kronosPredictions={kronosData || []}
          kronosLoading={kronosLoading}
          kronosError={
            kronosError instanceof Error ? kronosError.message : undefined
          }
          kronosDays={kronosDays}
          onKronosDaysChange={setKronosDays}
        />

        {/* BACKTEST SECTION */}
        <BacktestSection symbol={selectedSymbol} />
      </div>
    </AppShell>
  );
}
