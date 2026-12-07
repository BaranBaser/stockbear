import { compareOptionalNumber, formatOptionalNumber } from "@/lib/optional-financial-value";
import { LocalDataNotice } from "@/components/LocalDataNotice";
import { MarketDataStatus } from "@/components/MarketDataStatus";
import { useBistData } from "@/lib/useBistData";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, PageHeader, Sparkline } from "@/components/AppShell";
import { SharePicker } from "@/components/SharePicker";
import { assetLabels, assetPriceMismatchMessages, assetPriceUnit, assetSessionsPerYear, supportsCatalogAI, type Asset } from "@/lib/asset-catalog";
import { analyzeCatalogAsset, readAssetHistory, readAssetQuote, resolveAnalysisAsset } from "@/lib/asset-catalog.functions";
import { useNavigate } from "@tanstack/react-router";
import { stocks, findStock, SECTOR_MAP } from "@/lib/market-data";
import { useServerFn } from "@tanstack/react-start";
import { fetchSingleAiAnalysis, fetchKronosPrediction } from "@/lib/ai.functions";
import type { HistoryPoint } from "@/lib/market-feed";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, TrendingDown, Star, RefreshCw, BarChart3, Activity, Clock, Target, Zap, Brain } from "lucide-react";
import { useWatchlist } from "@/lib/storage";
import { z } from "zod";
import { useMemo, useState } from "react";
import { calcRSI, calcSMA, calcEMA, calcBollinger, calcMACD, findSupportResistance, calcStochastic, calcADX, calcCCI, calcATR, calcOBV, calcVWAP, calcVolatility, detectRegime, classifyTechnicalTrend } from "@/lib/ml.engine";
import { AiAnalysisResult } from "@/components/AiAnalysisResult";
import { CatalogSnapshotDate } from "@/components/CatalogSnapshotDate";

export const Route = createFileRoute("/analiz")({
  validateSearch: z.object({ symbol: z.string().max(120).optional(), asset: z.string().max(160).optional() }),
  component: AnalizRoute,
});

function AnalizRoute() {
  const { asset: id, symbol } = Route.useSearch();
  const navigate = Route.useNavigate();
  const resolveAsset = useServerFn(resolveAnalysisAsset);
  const matches = useQuery({
    queryKey: ["analysis-asset", id, symbol],
    queryFn: () => resolveAsset({ data: { id, symbol } }),
    staleTime: 60_000,
  });
  const choices = matches.data ?? [];
  if (choices.length === 1) return <AnalizPage key={choices[0].id} asset={choices[0]} />;
  return <AppShell>
    <PageHeader title="Varlık Analizi" subtitle={symbol ?? id ?? "Analiz için varlık seçin"} />
    <SharePicker label="Analiz için yatırım aracı ara" onAsset={(asset) => void navigate({ search: { asset: asset.id } })} />
    <p role="status">{matches.isPending ? "Varlık yükleniyor…" : matches.isError ? "Katalog alınamadı." :
      choices.length ? "Bu sembol birden fazla varlığa ait. Piyasayı seçin." : "Katalog kaydı bulunamadı."}</p>
    {matches.isError && <button className="underline" onClick={() => void matches.refetch()}>Tekrar dene</button>}
    {choices.map((asset) => <Link key={asset.id} to="/analiz" search={{ asset: asset.id }} className="block underline">
      {asset.name} · {asset.market} · {assetLabels[asset.kind]}
    </Link>)}
  </AppShell>;
}

const emptyHistory: HistoryPoint[] = [];
const ranges = [
  { k: "5d", l: "5G" }, { k: "1mo", l: "1A" }, { k: "3mo", l: "3A" },
  { k: "6mo", l: "6A" }, { k: "1y", l: "1Y" }, { k: "2y", l: "2Y" },
] as const;

function AnalizPage({ asset }: { asset: Asset }) {
  const selectedSymbol = asset.symbol;
  const isBist = asset.kind === "bist_pay";
  const staticStock = isBist ? findStock(selectedSymbol) : undefined;
  const trackedKey = isBist ? selectedSymbol : asset.id;
  const priceLabel = asset.kind === "endeks" ? "puan" : [
    asset.currency, assetPriceUnit(asset) === "troy ons" ? "/ troy ons" : "",
  ].filter(Boolean).join(" ");
  const watch = useWatchlist();
  const [timeRange, setTimeRange] = useState<(typeof ranges)[number]["k"]>("3mo");

  const fetchSingle = useServerFn(readAssetQuote);
  const fetchHistory = useServerFn(readAssetHistory);
  const fetchCatalogAi = useServerFn(analyzeCatalogAsset);

  const fetchAi = useServerFn(fetchSingleAiAnalysis);
  const fetchKronos = useServerFn(fetchKronosPrediction);
  const navigate = useNavigate();
  const [showAiAnalysis, setShowAiAnalysis] = useState(false);
  const [shareCount, setShareCount] = useState(1);
  const [kronosDays, setKronosDays] = useState(14);

  const { data: quoteResult, isLoading: loadingLive, isError: quoteError, isFetching: priceFetching, refetch: refreshPrice } = useQuery({
    queryKey: ["analysis-quote", asset.id],
    queryFn: () => fetchSingle({ data: asset.id }),
    enabled: Boolean(asset.providerSymbol),
    retry: false,
    refetchInterval: 120_000,
    staleTime: 60_000,
    throwOnError: false,
  });

  const { data: historyResult, isLoading: historyLoading, isError: historyQueryError, refetch: refreshHistory } = useQuery({
    queryKey: ["catalog-history", asset.id, timeRange],
    queryFn: () => fetchHistory({ data: { id: asset.id, range: timeRange } }),
    enabled: Boolean(asset.providerSymbol),
    retry: false,
    staleTime: 300_000,
    throwOnError: false,
  });

  const liveStock = quoteResult?.status === "ready" ? quoteResult.quote : undefined;
  const priceError = quoteError || quoteResult?.status === "unavailable";
  const priceMismatch = quoteResult?.status === "unavailable" ? quoteResult.reason : undefined;
  const history = historyResult?.status === "ready" ? historyResult.points : emptyHistory;
  const historyError = historyQueryError || historyResult?.status === "unavailable";
  const historyMismatch = historyResult?.status === "unavailable" ? historyResult.reason : undefined;
  const market = useBistData(0, isBist);
  const liveData = market.stocks;

  const { data: aiData, isLoading: loadingAi, isError: analysisError, refetch: refreshAnalysis } = useQuery({
    queryKey: ["analysis-ai", asset.id],
    queryFn: async () => {
      if (isBist) return fetchAi({ data: { symbol: selectedSymbol } });
      const result = await fetchCatalogAi({ data: asset.id });
      if (result.status !== "ready") throw new Error("Analiz için yeterli veri bulunamadı.");
      return result;
    },
    enabled: showAiAnalysis && supportsCatalogAI(asset),
    staleTime: 5 * 60 * 1000,
  });

  const { data: kronosData, isLoading: kronosLoading, isError: kronosError } = useQuery({
    queryKey: ["kronos-analysis", selectedSymbol, kronosDays],
    queryFn: () => fetchKronos({ data: { symbol: selectedSymbol, predDays: kronosDays } }),
    enabled: showAiAnalysis && isBist,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const popularStocks = useMemo(() => {
    const source = liveData;
    if (!isBist) return [];
    return source.length ? [...source].sort((a, b) => compareOptionalNumber(a.volume, b.volume, false)).slice(0, 15) : stocks.slice(0, 15);
  }, [isBist, liveData]);


  const stock = {
    symbol: selectedSymbol, name: asset.name === selectedSymbol ? liveStock?.name ?? asset.name : asset.name,
    sector: isBist ? SECTOR_MAP[selectedSymbol] || staticStock?.sector || "Diğer" : asset.market,
    price: liveStock?.price ?? history.at(-1)?.close,
    change: liveStock?.changePercent ?? 0, volume: liveStock?.volume ?? null,
    high52: liveStock?.high52 ?? null, low52: liveStock?.low52 ?? null, pe: liveStock?.pe ?? null,
  };

  // Gerçek teknik hesaplamalar
  const technicals = useMemo(() => {
    if (history.length < 50) return null;
    const closes = history.map((h) => h.close).filter(Boolean) as number[];
    const highs = history.map((h) => h.high);
    const lows = history.map((h) => h.low);
    const volumes = history.map((h) => h.volume);
    if (closes.length < 5) return null;

    const rsi = calcRSI(closes);
    const macd = calcMACD(closes);
    const bollinger = calcBollinger(closes);
    const sma20 = calcSMA(closes, 20);
    const sma50 = calcSMA(closes, 50);
    const ema12 = calcEMA(closes, 12);
    const ema26 = calcEMA(closes, 26);
    const { supports, resistances } = findSupportResistance(closes);
    const stochastic = calcStochastic(closes, highs, lows, 14, 3);
    const adx = calcADX(closes, highs, lows, 14);
    const cci = calcCCI(closes, highs, lows, 20);
    const atr = calcATR(closes, highs, lows, 14);
    const obv = calcOBV(closes, volumes);
    const vwap = calcVWAP(closes, volumes, highs, lows);

    const price = closes[closes.length - 1];
    const priceChange5d = closes.length >= 5 && closes[closes.length - 5] !== 0 ? ((price - closes[closes.length - 5]) / closes[closes.length - 5]) * 100 : 0;
    const priceChange1m = closes.length >= 20 && closes[closes.length - 20] !== 0 ? ((price - closes[closes.length - 20]) / closes[closes.length - 20]) * 100 : 0;
    const volatility = calcVolatility(closes, assetSessionsPerYear(asset));
    const regime = detectRegime(closes, volatility);

    // Sinyal hesaplama
    const rsiSignal = rsi === null ? "VERİ YOK" : rsi < 30 ? "AL" : rsi > 70 ? "SAT" : "NÖTR";
    const macdSignal = macd.hist > 0 ? "AL" : macd.hist < 0 ? "SAT" : "NÖTR";
    const bollingerSignal = price < bollinger.lower ? "AL" : price > bollinger.upper ? "SAT" : "NÖTR";
    const trendSignal = closes.length >= 50 ? classifyTechnicalTrend(sma20, sma50) : "VERİ YOK";
    const stochasticSignal = stochastic.k < 20 ? "AL" : stochastic.k > 80 ? "SAT" : "NÖTR";
    const adxSignal = adx > 25 ? "GÜÇLÜ TREND" : "ZAYIF";
    const cciSignal = cci < -100 ? "AL" : cci > 100 ? "SAT" : "NÖTR";

    // Genel sinyal
    const signals = [rsiSignal, macdSignal, bollingerSignal, stochasticSignal, cciSignal];
    const alCount = signals.filter((s) => s === "AL").length;
    const satCount = signals.filter((s) => s === "SAT").length;
    const overallSignal = alCount > satCount ? "AL" : satCount > alCount ? "SAT" : "BEKLE";

    return {
      close: price,
      rsi, macd, bollinger, sma20, sma50, ema12, ema26,
      stochastic, adx, cci, atr, obv, vwap,
      supports, resistances,
      priceChange5d, priceChange1m, volatility, regime,
      rsiSignal, macdSignal, bollingerSignal, trendSignal, overallSignal,
      stochasticSignal, adxSignal, cciSignal,
    };
  }, [asset, history]);

  const color = stock.change >= 0 ? "oklch(0.72 0.19 145)" : "oklch(0.65 0.22 25)";

  const chartData = history.map(h => h.close);


  return (
    <AppShell>
      <LocalDataNotice status={watch.storage} label="Takip listesi" />
      <PageHeader
        title={isBist ? "Hisse Analiz" : "Varlık Analizi"}
        subtitle={`${stock.symbol} — ${stock.name} · ${asset.market}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {liveStock && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[color:var(--success)] animate-pulse" />
                Sağlayıcı verisi
              </span>
            )}
            {asset.providerSymbol && <Link to="/grafik" search={{ asset: asset.id }} className="rounded-lg border border-border px-3 py-2 text-sm">Grafiği aç</Link>}
            <button disabled={!watch.storage.ready || Boolean(watch.storage.issue)} onClick={() => watch.toggle(trackedKey)} className="inline-flex items-center gap-2 bg-secondary border border-border rounded-lg px-3 py-2 text-sm hover:border-primary/40">
              <Star className={`w-4 h-4 ${watch.has(trackedKey) ? "fill-primary text-primary" : "text-muted-foreground"}`} />
              {watch.has(trackedKey) ? "Takipten Çıkar" : "Takibe Al"}
            </button>
            {supportsCatalogAI(asset) && <button
              onClick={() => setShowAiAnalysis(!showAiAnalysis)}
              className={`inline-flex items-center gap-2 border rounded-lg px-3 py-2 text-sm transition-colors ${showAiAnalysis ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border hover:border-primary/40 text-primary"}`}
            >
              <Brain className="w-4 h-4" />
              AI Analiz
            </button>}
          </div>
        }
      />

      {asset.providerSymbol
        ? <MarketDataStatus isLoading={loadingLive} isFetching={priceFetching} isError={priceError} hasData={!!liveStock} asOf={liveStock?.asOf} onRetry={() => refreshPrice()} />
        : <p role="status" className="text-sm text-muted-foreground">Bu katalog kaydına bağlı fiyat serisi yok.</p>}
      {priceMismatch && <p role="status" className="text-sm text-muted-foreground">{assetPriceMismatchMessages[priceMismatch]}</p>}
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <a href={asset.source} target="_blank" rel="noreferrer" className="text-sm underline">Katalog kaynağı</a>
        <CatalogSnapshotDate date={asset.date} />
      </div>
      {/* Hızlı seçim ve Arama */}
      <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between mb-4">
        <div className="flex flex-wrap gap-2 flex-1">
          {popularStocks.map((s) => (
            <Link key={s.symbol} to="/analiz" search={{ symbol: s.symbol }} className={`px-3 py-1.5 rounded-lg text-sm border transition-colors ${s.symbol === stock.symbol ? "bg-primary text-primary-foreground border-primary" : "bg-secondary border-border hover:border-primary/40"}`}>
              {s.symbol}
            </Link>
          ))}
        </div>
        <div className="w-full lg:w-96">
          <SharePicker label="Analiz için yatırım aracı ara" onAsset={(asset) => void navigate({
            to: "/analiz", search: { asset: asset.id },
          })} />
        </div>
      </div>

      {showAiAnalysis && (
        <div className="mb-6 animate-in slide-in-from-top-4 fade-in duration-300">
          <div className="rounded-xl border border-primary/40 bg-card p-6 shadow-lg shadow-primary/5">
            <div className="flex items-center justify-between mb-6 border-b border-border pb-4">
              <div className="flex items-center gap-2">
                <Brain className="w-6 h-6 text-primary" />
                <h2 className="text-xl font-bold">Yapay Zeka Karar Motoru Raporu</h2>
              </div>
              
              {/* PORTFÖY ADEDİ GİRİŞİ */}
              <div className="flex items-center gap-4 bg-secondary/30 px-4 py-2 rounded-lg border border-border">
                <label htmlFor="shareCount" className="text-sm font-semibold text-muted-foreground">Miktar {assetPriceUnit(asset) && `(${assetPriceUnit(asset)})`}</label>
                <div className="flex items-center gap-2">
                  <input 
                    id="shareCount"
                    type="number" 
                    min="1"
                    aria-label="Portföydeki adet"
                    className="w-20 bg-background border border-border rounded px-2 py-1 text-right text-sm font-bold focus:outline-none focus:border-primary/60"
                    value={shareCount}
                    onChange={(e) => setShareCount(Math.max(1, parseInt(e.target.value) || 1))}
                  />
                </div>
              </div>
            </div>
            
            {analysisError && <p role="alert" className="text-sm text-destructive">Analiz hesaplanamadı. <button className="underline" onClick={() => refreshAnalysis()}>Tekrar dene</button></p>}
            <AiAnalysisResult
              analysis={aiData?.analysis || null}
              shareCount={shareCount}
              isLoading={loadingAi}
              kronosPredictions={kronosData?.predictions}
              kronosModel={kronosData?.status === "ready" ? kronosData.model : undefined}
              kronosLoading={kronosLoading}
              kronosError={kronosError || kronosData?.status === "unavailable" ? "Sağlayıcı yanıtı kullanılamadı." : undefined}
              kronosDays={kronosDays}
              onKronosDaysChange={isBist && kronosData?.status !== "disabled" ? setKronosDays : undefined}
            />
          </div>
        </div>
      )}

      {asset.providerSymbol && <div className="grid lg:grid-cols-3 gap-4">
        {/* Sol kolon — Grafik ve temel bilgiler */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="text-xs text-muted-foreground">{liveStock ? stock.sector : stock.price === undefined ? stock.sector : "Son tamamlanan kapanış"}</div>
                <div className="text-3xl font-bold mt-1">{stock.price?.toLocaleString("tr-TR", { maximumFractionDigits: asset.kind === "doviz" ? 4 : 2 }) ?? "—"} <span className="text-lg text-muted-foreground">{priceLabel}</span></div>
                {liveStock && <div className={`text-sm flex items-center gap-1 mt-1 ${stock.change >= 0 ? "text-[color:var(--success)]" : "text-destructive"}`}>
                  {stock.change >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                  {stock.change >= 0 ? "+" : ""}{stock.change.toFixed(2)}% bugün
                </div>}
              </div>
              {loadingLive && <RefreshCw className="w-4 h-4 animate-spin text-muted-foreground" />}
            </div>

            <div className="flex gap-1 mb-3">
              {ranges.map((r) => (
                <button
                  key={r.k}
                  onClick={() => setTimeRange(r.k)}
                  className={`px-3 py-1 rounded text-xs transition-colors ${timeRange === r.k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary"}`}
                >
                  {r.l}
                </button>
              ))}
            </div>

            <MarketDataStatus isLoading={historyLoading} isError={historyError} hasData={history.length > 0} asOf={history.at(-1)?.date} onRetry={() => refreshHistory()} label="Son tamamlanmış mum başlangıcı" />
            {historyMismatch && historyMismatch !== priceMismatch && <p role="status" className="text-sm text-muted-foreground">{assetPriceMismatchMessages[historyMismatch]}</p>}
            {chartData.length > 1 && <Sparkline data={chartData} color={color} height={260} width={800} />}

            {history.length > 0 && (
              <div className="flex items-center gap-1 mt-2 text-[10px] text-muted-foreground">
                <Clock className="w-3 h-3" />
                {history.length} günlük veri
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-6 border-t border-border">
              {[
                { l: "Hacim", v: formatOptionalNumber(
                  asset.kind === "endeks" || asset.kind === "doviz" ? null : stock.volume,
                  (n) => `${(n / 1e6).toFixed(2)} Mn${isBist ? " lot" : ""}`,
                ) },
                { l: "Piyasa Değeri", v: formatOptionalNumber(liveStock?.marketCap ?? null, (n) => `${n.toLocaleString("tr-TR")} ${asset.currency ?? ""}`) },
                { l: "F/K Oranı", v: formatOptionalNumber(stock.pe, (n) => n.toFixed(1)) },
                { l: "52H Aralığı", v: `${stock.low52 ?? "—"} - ${stock.high52 ?? "—"}` },
              ].map((k) => (
                <div key={k.l}><div className="text-xs text-muted-foreground">{k.l}</div><div className="text-sm font-semibold mt-1">{k.v}</div></div>
              ))}
            </div>
          </div>

          {history.length > 0 && history.length < 50 && <p className="text-sm text-muted-foreground">Teknik göstergeler için en az 50 geçerli günlük mum gerekiyor. Daha uzun bir tarih aralığı seçin.</p>}
          {/* Teknik göstergeler — gerçek hesaplamalar */}
          {technicals && (
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <Activity className="w-4 h-4 text-primary" />
                <div className="font-semibold text-sm">Teknik Göstergeler</div>
                <div className={`ml-auto text-xs font-bold px-2 py-1 rounded ${technicals.overallSignal === "AL" ? "bg-[color:var(--success)]/20 text-[color:var(--success)]" : technicals.overallSignal === "SAT" ? "bg-destructive/20 text-destructive" : "bg-muted text-muted-foreground"}`}>
                  {asset.kind === "endeks" ? "TEKNİK GÖRÜNÜM" : "GENEL"}: {technicals.overallSignal}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { name: "RSI (14)", value: technicals.rsi?.toFixed(1) ?? "—", signal: technicals.rsiSignal },
                  { name: "MACD", value: technicals.macd.hist > 0 ? `+${technicals.macd.hist.toFixed(2)}` : technicals.macd.hist.toFixed(2), signal: technicals.macdSignal },
                  { name: "Bollinger", value: technicals.close < technicals.bollinger.lower ? "Alt Bant" : technicals.close > technicals.bollinger.upper ? "Üst Bant" : "Orta", signal: technicals.bollingerSignal },
                  { name: "Trend (SMA)", value: technicals.trendSignal, signal: technicals.trendSignal === "YÜKSELEN" ? "AL" : technicals.trendSignal === "DÜŞEN" ? "SAT" : "NÖTR" },
                  { name: "SMA 20", value: `${technicals.sma20.toFixed(2)} ${priceLabel}`, signal: technicals.close > technicals.sma20 ? "Üzerinde" : "Altında" },
                  { name: "SMA 50", value: `${technicals.sma50.toFixed(2)} ${priceLabel}`, signal: technicals.close > technicals.sma50 ? "Üzerinde" : "Altında" },
                  { name: "Stochastic %K", value: technicals.stochastic.k.toFixed(1), signal: technicals.stochasticSignal },
                  { name: "ADX", value: technicals.adx.toFixed(1), signal: technicals.adxSignal },
                  { name: "CCI", value: technicals.cci.toFixed(0), signal: technicals.cciSignal },
                  { name: "Yıllık volatilite", value: `${technicals.volatility.toFixed(1)}%`, signal: technicals.volatility > 40 ? "YÜKSEK" : technicals.volatility < 20 ? "DÜŞÜK" : "NORMAL" },
                  { name: "Değişim (5G)", value: `${technicals.priceChange5d >= 0 ? "+" : ""}${technicals.priceChange5d.toFixed(2)}%`, signal: technicals.priceChange5d > 0 ? "POZİTİF" : "NEGATİF" },
                  { name: "ATR", value: `${technicals.atr.toFixed(2)} ${priceLabel}`, signal: technicals.atr > technicals.close * 0.03 ? "YÜKSEK" : "NORMAL" },
                ].map((g) => (
                  <div key={g.name} className="flex items-center justify-between p-2.5 rounded-lg bg-secondary/40">
                    <span className="text-xs text-muted-foreground">{g.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium">{g.value}</span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${g.signal === "AL" || g.signal === "POZİTİF" || g.signal === "Üzerinde" || g.signal === "GÜÇLÜ TREND" ? "bg-[color:var(--success)]/20 text-[color:var(--success)]" : g.signal === "SAT" || g.signal === "NEGATİF" || g.signal === "Altında" || g.signal === "YÜKSEK" ? "bg-destructive/20 text-destructive" : "bg-muted text-muted-foreground"}`}>
                        {g.signal}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Rejim Kartı */}
              <div className="mt-4 p-3 rounded-lg border border-border bg-secondary/20 flex items-center justify-between">
                <span className="text-xs font-bold text-muted-foreground uppercase">Piyasa Rejimi</span>
                <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                  technicals.regime === "TRENDING_UP" ? "bg-[color:var(--success)]/20 text-[color:var(--success)]" :
                  technicals.regime === "TRENDING_DOWN" ? "bg-destructive/20 text-destructive" :
                  technicals.regime === "HIGH_VOLATILITY" ? "bg-orange-500/20 text-orange-500" :
                  "bg-yellow-500/20 text-yellow-500"
                }`}>
                  {technicals.regime === "TRENDING_UP" ? "↑ Yükselen Trend" :
                   technicals.regime === "TRENDING_DOWN" ? "↓ Düşen Trend" :
                   technicals.regime === "HIGH_VOLATILITY" ? "⚡ Yüksek Volatilite" : "→ Yatay"}
                </span>
              </div>
            </div>
          )}

          {/* Destek ve Direnç seviyeleri */}
          {technicals && (technicals.supports.length > 0 || technicals.resistances.length > 0) && (
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <Target className="w-4 h-4 text-primary" />
                <div className="font-semibold text-sm">Destek & Direnç Seviyeleri</div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-muted-foreground mb-2">Direnç Seviyeleri</div>
                  <div className="space-y-1">
                    {technicals.resistances.slice(0, 3).map((r, i) => (
                      <div key={i} className="flex items-center justify-between p-2 rounded bg-destructive/10 text-xs">
                        <span className="text-destructive font-medium">R{i + 1}</span>
                        <span className="font-semibold">{r.toFixed(2)} {priceLabel}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground mb-2">Destek Seviyeleri</div>
                  <div className="space-y-1">
                    {technicals.supports.slice(0, 3).map((s, i) => (
                      <div key={i} className="flex items-center justify-between p-2 rounded bg-[color:var(--success)]/10 text-xs">
                        <span className="text-[color:var(--success)] font-medium">S{i + 1}</span>
                        <span className="font-semibold">{s.toFixed(2)} {priceLabel}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sağ kolon — Ek bilgiler */}
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 mb-3">
              <BarChart3 className="w-4 h-4 text-primary" />
              <div className="font-semibold text-sm">Fiyat Bilgileri</div>
            </div>
            <div className="space-y-2">
              {[
                { l: "Son Mum Açılışı", v: formatOptionalNumber(history.at(-1)?.open ?? null, (n) => `${n.toFixed(2)} ${priceLabel}`) },
                { l: "Gün İçi En Yüksek", v: formatOptionalNumber(liveStock?.high ?? null, (n) => `${n.toFixed(2)} ${priceLabel}`) },
                { l: "Gün İçi En Düşük", v: formatOptionalNumber(liveStock?.low ?? null, (n) => `${n.toFixed(2)} ${priceLabel}`) },
                { l: "52 Hafta Yüksek", v: formatOptionalNumber(stock.high52, (n) => `${n} ${priceLabel}`) },
                { l: "52 Hafta Düşük", v: formatOptionalNumber(stock.low52, (n) => `${n} ${priceLabel}`) },
                { l: "52H Orta Nokta", v: stock.high52 === null || stock.low52 === null ? "—" : `${((stock.high52 + stock.low52) / 2).toFixed(2)} ${priceLabel}` },
                { l: "Fiyat / 52H Yüksek", v: stock.price !== undefined && stock.high52 !== null && stock.high52 > 0 ? `${((stock.price / stock.high52) * 100).toFixed(1)}%` : "—" },
              ].map((item) => (
                <div key={item.l} className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{item.l}</span>
                  <span className="font-medium">{item.v}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Sektör bilgisi */}
          {isBist && <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 mb-3">
              <Zap className="w-4 h-4 text-primary" />
              <div className="font-semibold text-sm">Sektör Analizi</div>
            </div>
            <div className="space-y-2">
              {[
                { l: "Sektör", v: SECTOR_MAP[stock.symbol] || stock.sector },
                { l: "F/K Oranı", v: formatOptionalNumber(stock.pe, (n) => n.toFixed(1)) },
                { l: "Değerlendirme", v: stock.pe === null ? "—" : stock.pe > 0 && stock.pe < 10 ? "Değerli" : stock.pe >= 10 && stock.pe < 20 ? "Normal" : stock.pe >= 20 ? "Pahalı" : "-" },
              ].map((item) => (
                <div key={item.l} className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{item.l}</span>
                  <span className="font-medium">{item.v}</span>
                </div>
              ))}
            </div>
          </div>}

          {/* Uyarı */}
          <div className="rounded-xl border border-primary/30 p-5" style={{ background: "linear-gradient(135deg, oklch(0.22 0.05 82 / 0.3), oklch(0.18 0.01 260))" }}>
            <div className="text-sm font-semibold">Veri Kaynağı</div>
            <p className="text-xs text-muted-foreground mt-2">
              Fiyatlar Yahoo Finance tarafından sağlanmaktadır. Veriler gecikmeli olabilir. Teknik göstergeler gerçek fiyat verilerinden hesaplanmıştır. Yatırım tavsiyesi değildir.
            </p>
          </div>
        </div>
      </div>
      }
    </AppShell>
  );
}
