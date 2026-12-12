import { MarketDataStatus } from "@/components/MarketDataStatus";
import { SessionOutcome } from "@/components/SessionOutcome";
import { OhlcvChart } from "@/components/OhlcvChart";
import { historyThroughSource } from "@/lib/ohlcv-chart";
import type { MarketQuote } from "@/lib/market-feed";
import { useBistData } from "@/lib/useBistData";
import { compareDecimal, comparePercentChange, comparePriceReturns, formatShareVolume } from "@/lib/decimal";
import { isNear52WeekHigh, isNear52WeekLow } from "@/lib/screener-rules";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, PageHeader } from "@/components/AppShell";
import { Filter, RefreshCw, TrendingUp, TrendingDown, BarChart3, Activity } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { fetchBistSessionSignals, fetchStockHistory } from "@/lib/ai.functions";
import { z } from "zod";

const screenerSearchSchema = z.object({
  preset: z.enum(["hepsi", "yüksekHacim", "yükselen", "52Hdüşük", "teknoloji", "bankacılık"]).optional().catch(undefined),
  sector: z.string().optional(),
  sort: z.enum(["changePercent", "volume", "price"]).optional().catch(undefined),
});

export const Route = createFileRoute("/screener")({
  validateSearch: screenerSearchSchema,
  head: () => ({
    meta: [
      { title: "Hisse Screener — stockbear" },
      { name: "description", content: "48 BIST hissesini kriterlerinize göre filtreleyin." },
      { property: "og:title", content: "Hisse Screener — stockbear" },
    ],
  }),
  component: ScreenerPage,
});

type FilterPreset = "hepsi" | "yüksekHacim" | "yükselen" | "52Hdüşük" | "teknoloji" | "bankacılık";

function decimalBound(value: string) {
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) && value.length < 64
    ? value.replace(/^([+-]?)\./, (_, sign: string) => sign + "0.")
    : "";
}

const exactPrice = (quote: MarketQuote) => quote.decimalText?.regularMarketPrice ?? quote.price;
const exactBase = (quote: MarketQuote) => quote.decimalText?.previousClose ?? quote.decimalText?.chartPreviousClose ?? quote.prevClose;
const returnDirection = (quote: MarketQuote) => compareDecimal(exactPrice(quote), exactBase(quote));

function ScreenerPage() {
  const { preset: urlPreset, sector: urlSector, sort: urlSort } = Route.useSearch();
  const navigate = Route.useNavigate();
  const fetchSessionSignals = useServerFn(fetchBistSessionSignals);
  const fetchHistory = useServerFn(fetchStockHistory);
  const [draftSignalDate, setDraftSignalDate] = useState("");
  const [signalDate, setSignalDate] = useState("");
  const [signalOffset, setSignalOffset] = useState(0);
  const [chartSymbol, setChartSymbol] = useState("");
  const sessionSignalsQuery = useQuery({
    queryKey: ["bist-session-signals", signalDate, signalOffset],
    queryFn: () => fetchSessionSignals({ data: { date: signalDate, offset: signalOffset } }),
    enabled: !!signalDate,
    retry: false,
    staleTime: 300_000,
  });
  const chartRow = sessionSignalsQuery.data?.items.find((row) => row.symbol === chartSymbol);
  const chartSource = chartRow?.analysis.asOf;
  const chartHistory = useQuery({
    queryKey: ["session-chart-history", chartSymbol],
    queryFn: () => fetchHistory({ data: { symbol: chartSymbol, range: "1y" } }),
    enabled: !!chartSource,
    staleTime: 300_000,
    retry: false,
  });
  const chartBars = useMemo(() => historyThroughSource(chartHistory.data ?? [], chartSource ?? "").slice(-50), [chartHistory.data, chartSource]);
  const [preset, setPresetState] = useState<FilterPreset>((urlPreset as FilterPreset) || "hepsi");
  const [sector, setSectorState] = useState(urlSector || "Tümü");
  const [minChange, setMinChange] = useState("");
  const [maxChange, setMaxChange] = useState("");
  const [minVolume, setMinVolume] = useState(0);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [onlyGainers, setOnlyGainers] = useState(false);
  const [onlyLosers, setOnlyLosers] = useState(false);
  const [near52Low, setNear52Low] = useState(false);
  const [near52High, setNear52High] = useState(false);
  const [sortBy, setSortBy] = useState<"changePercent" | "volume" | "price">((urlSort as "changePercent" | "volume" | "price") || "changePercent");
  const invalidChangeRange = !!(minChange && maxChange && compareDecimal(minChange, maxChange) > 0);
  const invalidPriceRange = !!(minPrice && maxPrice && compareDecimal(minPrice, maxPrice) > 0);
  const invalidRange = invalidChangeRange || invalidPriceRange;

  const applyFilter = (newPreset: FilterPreset, newSector: string, newSort: "changePercent" | "volume" | "price") => {
    setPresetState(newPreset);
    setSectorState(newSector);
    setSortBy(newSort);
    navigate({ search: { preset: newPreset === "hepsi" ? undefined : newPreset, sector: newSector === "Tümü" ? undefined : newSector, sort: newSort === "changePercent" ? undefined : newSort }, replace: true });
  };
  const setSector = (s: string) => {
    setSectorState(s);
    navigate({ search: { preset: preset === "hepsi" ? undefined : preset, sector: s === "Tümü" ? undefined : s, sort: sortBy === "changePercent" ? undefined : sortBy }, replace: true });
  };


  const market = useBistData();
  const liveData = market.stocks;
  const { isLoading, refetch, isFetching, isError } = market;

  const displayData = liveData;

  const sectors = ["Tümü", ...Array.from(new Set(displayData.map((s) => s.sector)))];

  const filtered = useMemo(() => {
    if (invalidRange) return [];
    let arr = [...displayData];

    // Preset filtreleri
    if (preset === "yüksekHacim") arr = arr.filter((s) => s.volume > 1e9);
    if (preset === "yükselen") arr = arr.filter((s) => returnDirection(s) > 0);
    if (preset === "52Hdüşük") arr = arr.filter((s) => isNear52WeekLow(s.decimalText?.regularMarketPrice ?? s.price, s.decimalText?.fiftyTwoWeekLow ?? s.low52));

    // Manuel filtreler
    if (sector !== "Tümü") arr = arr.filter((s) => s.sector === sector);
    arr = arr.filter((s) => {
      const price = exactPrice(s);
      const base = exactBase(s);
      return (!minChange || comparePercentChange(base, price, minChange) >= 0) &&
        (!maxChange || comparePercentChange(base, price, maxChange) <= 0) &&
        (!minPrice || compareDecimal(price, minPrice) >= 0) &&
        (!maxPrice || compareDecimal(price, maxPrice) <= 0);
    });
    arr = arr.filter((s) => s.volume >= minVolume * 1e6);
    if (onlyGainers) arr = arr.filter((s) => returnDirection(s) > 0);
    if (onlyLosers) arr = arr.filter((s) => returnDirection(s) < 0);
    if (near52Low) arr = arr.filter((s) => isNear52WeekLow(s.decimalText?.regularMarketPrice ?? s.price, s.decimalText?.fiftyTwoWeekLow ?? s.low52));
    if (near52High) arr = arr.filter((s) => isNear52WeekHigh(s.decimalText?.regularMarketPrice ?? s.price, s.decimalText?.fiftyTwoWeekHigh ?? s.high52));

    // Sıralama
    arr.sort((a, b) => {
      switch (sortBy) {
        case "changePercent": return comparePriceReturns(exactBase(b), exactPrice(b), exactBase(a), exactPrice(a));
        case "volume": return compareDecimal(b.decimalText?.regularMarketVolume ?? b.volume, a.decimalText?.regularMarketVolume ?? a.volume);
        case "price": return compareDecimal(b.decimalText?.regularMarketPrice ?? b.price, a.decimalText?.regularMarketPrice ?? a.price);
        default: return 0;
      }
    });

    return arr;
  }, [preset, sector, minChange, maxChange, minVolume, minPrice, maxPrice, onlyGainers, onlyLosers, near52Low, near52High, sortBy, displayData, invalidRange]);

  const resetFilters = () => {
    applyFilter("hepsi", "Tümü", "changePercent");
    setMinChange("");
    setMaxChange("");
    setMinVolume(0);
    setMinPrice("");
    setMaxPrice("");
    setOnlyGainers(false);
    setOnlyLosers(false);
    setNear52Low(false);
    setNear52High(false);
    setSortBy("changePercent");
  };

  const SectorBar = () => {
    const sectorCounts = displayData.reduce((acc, s) => {
      acc[s.sector] = (acc[s.sector] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const maxCount = Math.max(1, ...Object.values(sectorCounts));
    return (
      <div className="space-y-2">
        {Object.entries(sectorCounts).sort((a, b) => b[1] - a[1]).map(([name, count]) => (
          <div key={name} className="flex items-center gap-2">
            <div className="w-20 text-xs text-muted-foreground truncate">{name}</div>
            <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-primary/60 rounded-full" style={{ width: `${(count / maxCount) * 100}%` }} />
            </div>
            <div className="w-8 text-xs text-right text-muted-foreground">{count}</div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <AppShell>
      <PageHeader
        title="Hisse Screener"
        subtitle={`${displayData.length} hisse içinden kriterlerinize göre filtreleyin.`}
        action={
          <button onClick={() => refetch()} disabled={isFetching} className="bg-secondary border border-border rounded-lg px-4 py-2 text-sm inline-flex items-center gap-2 hover:border-primary/40 disabled:opacity-50">
            <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
            Yenile
          </button>
        }
      />

      <MarketDataStatus {...market} hasData={liveData.length > 0} onRetry={() => refetch()} label="En eski fiyat zamanı" />
      <section className="rounded-xl border border-border bg-card p-4 space-y-3" aria-label="Tarihe göre BIST sinyal taraması">
        <div>
          <h2 className="font-semibold">Tarihe göre tek seans sinyal taraması</h2>
          <p className="text-xs text-muted-foreground">Yalnız doğrulanmış BIST 2026 günlük seansları. Her puan yalnızca seçilen seansa kadar olan mumlardan hesaplanır; sonraki seans kapanışı gerçekleşen sonuç olarak ayrı gösterilir.</p>
        </div>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          if (!draftSignalDate) return;
          if (draftSignalDate === signalDate && signalOffset === 0) {
            void sessionSignalsQuery.refetch();
            return;
          }
          setChartSymbol("");
          setSignalOffset(0);
          setSignalDate(draftSignalDate);
        }}>
          <label className="grid gap-1 text-xs">Seans tarihi
            <input aria-label="Sinyal taraması seans tarihi" type="date" min="2026-01-02" max="2026-12-31" required value={draftSignalDate} onChange={(event) => setDraftSignalDate(event.target.value)} className="rounded border border-border bg-background px-2 py-1.5" />
          </label>
          <button type="submit" disabled={!draftSignalDate || sessionSignalsQuery.isFetching} className="rounded-lg border border-primary/50 px-3 py-1.5 text-sm disabled:opacity-50">Tara</button>
          {sessionSignalsQuery.isFetching && <span role="status" className="text-xs text-muted-foreground">Seçilen seans taranıyor…</span>}
        </form>
        {sessionSignalsQuery.isError && <p role="alert" className="text-xs text-destructive">Tarama yapılamadı: {sessionSignalsQuery.error instanceof Error ? sessionSignalsQuery.error.message : "Kaynak verisi alınamadı."}</p>}
        {sessionSignalsQuery.data && <div aria-live="polite" className="space-y-2">
          <p className="text-xs text-muted-foreground"><time dateTime={signalDate}>{signalDate}</time> · {sessionSignalsQuery.data.loadedCount} sembol yüklendi · {sessionSignalsQuery.data.failedSymbols.length} başarısız · {sessionSignalsQuery.data.skippedSymbols.length} süre nedeniyle atlandı · yalnız bu sayfa: {sessionSignalsQuery.data.requestedCount}/{sessionSignalsQuery.data.universeCount}</p>
          {sessionSignalsQuery.data.items.length > 0 && (
            <label className="flex flex-wrap items-center gap-2 text-sm">
              Kaynak seans grafiği
              <select value={chartRow?.symbol ?? ""} onChange={(event) => setChartSymbol(event.target.value)} className="rounded border border-border bg-background px-2 py-1">
                <option value="">Sembol seçin</option>
                {sessionSignalsQuery.data.items.map((row) => <option key={row.symbol}>{row.symbol}</option>)}
              </select>
            </label>
          )}
          {chartRow && (chartHistory.isFetching ? <p role="status">Kaynak mumlar yükleniyor…</p>
            : chartBars.length > 0 ? <OhlcvChart key={chartSymbol + chartSource} history={chartBars} symbol={chartSymbol} />
              : <p role="status">Seçili sinyalin kaynak mumu alınamadı.</p>)}
          <div className="overflow-x-auto">
            <table className="w-full text-xs"><thead><tr className="text-left text-muted-foreground"><th className="py-2">Sembol</th><th>Sinyal / puan ve açıklama</th><th>Kaynak kapanışı</th><th>Sonraki seans</th><th>Gerçek kapanış / yön</th></tr></thead><tbody>
              {sessionSignalsQuery.data.items.map((row) => <tr key={row.symbol} className="border-t border-border"><td className="py-2 font-semibold"><Link to="/grafik" search={{ symbol: row.symbol }}>{row.symbol}</Link></td><td>{row.analysis.decision} · {row.analysis.rawScore} puan · {row.analysis.explanation?.join("; ")}</td><td>{row.analysis.currentPriceText?.replace(".", ",")} {row.currency}</td><td>{row.analysis.targetSessionDate ?? "—"}</td><td>{row.analysis.targetCloseText?.replace(".", ",") ?? "—"}<br /><SessionOutcome decision={row.analysis.decision} direction={row.analysis.outcome} originClose={row.analysis.currentPriceText} targetClose={row.analysis.targetCloseText} /></td></tr>)}
              {sessionSignalsQuery.data.items.length === 0 && <tr><td colSpan={5} className="py-3 text-muted-foreground">Bu sayfada doğrulanmış seans sonucu yok.</td></tr>}
            </tbody></table>
          </div>
          <div className="flex justify-between">
            <button type="button" disabled={!signalOffset || sessionSignalsQuery.isFetching} onClick={() => setSignalOffset(Math.max(0, signalOffset - 20))} className="text-xs underline disabled:opacity-40">Önceki 20</button>
            <button type="button" disabled={sessionSignalsQuery.data.nextOffset === null || sessionSignalsQuery.isFetching} onClick={() => setSignalOffset(sessionSignalsQuery.data!.nextOffset ?? signalOffset)} className="text-xs underline disabled:opacity-40">Sonraki 20</button>
          </div>
        </div>}
      </section>
      {/* Preset butonları */}
      <div className="flex flex-wrap gap-2">
        {([
          { k: "hepsi", l: "Tümü", icon: BarChart3 },
          { k: "yüksekHacim", l: "Yüksek Hacim (>1 Mlr lot)", icon: Activity },
          { k: "yükselen", l: "Yükselenler", icon: TrendingUp },
          { k: "52Hdüşük", l: "52H düşüğünden <%15", icon: TrendingDown },
          { k: "teknoloji", l: "Teknoloji", icon: Filter },
          { k: "bankacılık", l: "Bankacılık", icon: Filter },
        ] as const).map((p) => (
          <button
            key={p.k}
            onClick={() => {
              let newSector = "Tümü";
              let newSort: "changePercent" | "price" | "volume" = "changePercent";
              if (p.k === "teknoloji") { newSector = "Teknoloji"; }
              else if (p.k === "bankacılık") { newSector = "Bankacılık"; }
              else if (p.k === "yüksekHacim") { newSort = "volume"; }
              else if (p.k === "52Hdüşük") { newSort = "price"; }
              applyFilter(p.k, newSector, newSort);
            }}
            aria-pressed={preset === p.k}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm border transition-colors ${preset === p.k ? "bg-primary text-primary-foreground border-primary" : "bg-secondary border-border hover:border-primary/40"}`}
          >
            <p.icon className="w-3.5 h-3.5" />
            {p.l}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-4 gap-4">
        {/* Filtre paneli */}
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2"><Filter className="w-4 h-4 text-primary" /><div className="font-semibold text-sm">Filtreler</div></div>
              <button onClick={resetFilters} aria-label="Filtreleri sıfırla" className="text-xs text-primary hover:underline">Sıfırla</button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs text-muted-foreground">Sektör</label>
                <select value={sector} onChange={(e) => setSector(e.target.value)} aria-label="Sektör filtresi" className="w-full mt-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm">
                  {sectors.map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>

              <div>
                <label className="text-xs text-muted-foreground">Fiyat aralığı (TRY), boş değer sınır koymaz</label>
                <div className="flex gap-2 mt-1">
                  <input type="number" step="any" value={minPrice} onChange={(e) => setMinPrice(decimalBound(e.target.value))} aria-label="Minimum fiyat" className="w-1/2 bg-secondary border border-border rounded-lg px-2 py-1.5 text-xs" placeholder="Min" />
                  <input type="number" step="any" value={maxPrice} onChange={(e) => setMaxPrice(decimalBound(e.target.value))} aria-label="Maksimum fiyat" className="w-1/2 bg-secondary border border-border rounded-lg px-2 py-1.5 text-xs" placeholder="Max" />
                </div>
              </div>

              {invalidPriceRange && <p role="alert" className="text-xs text-destructive">Minimum fiyat, maksimum değerden büyük olamaz.</p>}

              <div>
                <label className="text-xs text-muted-foreground">Son seans değişim aralığı (güncel fiyat / önceki kapanış), boş değer sınır koymaz</label>
                <div className="flex gap-2 mt-1">
                  <input type="number" step="any" value={minChange} onChange={(e) => setMinChange(decimalBound(e.target.value))} aria-label="Minimum değişim" placeholder="Sınır yok" className="w-1/2 bg-secondary border border-border rounded-lg px-2 py-1.5 text-xs" />
                  <input type="number" step="any" value={maxChange} onChange={(e) => setMaxChange(decimalBound(e.target.value))} aria-label="Maksimum değişim" placeholder="Sınır yok" className="w-1/2 bg-secondary border border-border rounded-lg px-2 py-1.5 text-xs" />
                </div>
                {invalidChangeRange && <p role="alert" className="mt-1 text-xs text-destructive">Minimum değişim, maksimum değerden büyük olamaz.</p>}
              </div>

              <div>
                <label className="text-xs text-muted-foreground">Min. Hacim: {minVolume} Mn lot</label>
                <input type="range" min={0} max={5000} step={100} value={minVolume} onChange={(e) => setMinVolume(+e.target.value)} aria-label="Minimum hacim" className="w-full accent-primary" />
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={onlyGainers} onChange={(e) => { setOnlyGainers(e.target.checked); setOnlyLosers(false); }} className="accent-primary" />
                  Sadece Yükselenler
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={onlyLosers} onChange={(e) => { setOnlyLosers(e.target.checked); setOnlyGainers(false); }} className="accent-primary" />
                  Sadece Düşenler
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={near52Low} onChange={(e) => { setNear52Low(e.target.checked); setNear52High(false); }} className="accent-primary" />
                  52H düşüğünden &lt;%15
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={near52High} onChange={(e) => { setNear52High(e.target.checked); setNear52Low(false); }} className="accent-primary" />
                  52H zirvesinden &lt;%15
                </label>
              </div>

              <div>
                <label className="text-xs text-muted-foreground">Sıralama</label>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="w-full mt-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm">
                  <option value="changePercent">Değişim (%)</option>
                  <option value="volume">Hacim</option>
                  <option value="price">Fiyat</option>
                </select>
              </div>
            </div>

            <div className="pt-4 border-t border-border mt-4">
              <div className="text-center">
                <div className="text-3xl font-bold text-primary">{invalidRange ? "—" : filtered.length}</div>
                <div className="text-xs text-muted-foreground">hisse eşleşti</div>
              </div>
            </div>
          </div>

          {/* Sektör dağılımı */}
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="font-semibold text-sm mb-3">Sektör Dağılımı</div>
            <SectorBar />
          </div>
        </div>

        {/* Sonuç tablosu */}
        <div className="lg:col-span-3 rounded-xl border border-border bg-card overflow-hidden">
          {isLoading && (
            <div className="p-8 text-center text-muted-foreground text-sm animate-pulse">Piyasa verileri yükleniyor...</div>
          )}
          {isError && !isLoading && (
            <div className="p-8 text-center text-destructive text-sm">
              Veriler yüklenemedi. <button onClick={() => refetch()} className="underline hover:no-underline">Tekrar dene</button>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border bg-secondary/30">
                  <th className="text-left p-3 font-normal">Hisse</th>
                  <th className="text-left font-normal">Sektör</th>
                  <th className="text-right font-normal">Fiyat</th>
                  <th className="text-right font-normal">Değişim</th>
                  <th className="text-right font-normal">Hacim</th>
                  <th className="text-right font-normal">52 hafta<br />Dip / Zirve</th>
                </tr>
              </thead>
              <tbody>
                {!invalidRange && filtered.map((s) => (
                  <tr key={s.symbol} className="border-b border-border hover:bg-secondary/40 transition-colors">
                    <td className="p-3">
                      <Link to="/analiz" search={{ symbol: s.symbol }} className="font-semibold hover:text-primary">{s.symbol}</Link>
                      <div className="text-xs text-muted-foreground truncate max-w-[100px]">{s.name}</div><div className="text-[10px] text-muted-foreground">{new Date(s.asOf).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}{market.unavailableSymbols.includes(s.symbol) ? " · Yenilenemedi" : ""}</div>
                    </td>
                    <td className="text-muted-foreground text-xs">{s.sector}</td>
                    <td className="text-right">{typeof s.price === "number" ? (s.decimalText?.regularMarketPrice ?? String(s.price)).replace(".", ",") : s.price} {s.currency}</td>
                    <td className="text-right">
                      <span className={`font-semibold ${s.changePercent >= 0 ? "text-[color:var(--success)]" : "text-destructive"}`}>
                        {s.changePercent >= 0 ? "+" : ""}{typeof s.changePercent === "number" ? String(s.changePercent).replace(".", ",") : s.changePercent}%
                      </span>
                    </td>
                    <td className="text-right text-muted-foreground text-xs">{formatShareVolume(s.volume)}</td>
                    <td className="text-right text-xs text-muted-foreground">{s.low52 > 0 ? (s.decimalText?.fiftyTwoWeekLow ?? String(s.low52)).replace(".", ",") : "—"} / {s.high52 > 0 ? (s.decimalText?.fiftyTwoWeekHigh ?? String(s.high52)).replace(".", ",") : "—"}</td>
                  </tr>
                ))}
                {invalidChangeRange && <tr><td colSpan={6} className="p-8 text-center text-destructive text-sm">Minimum değişim, maksimum değerden büyük olamaz.</td></tr>}
                {!invalidChangeRange && filtered.length === 0 && !isLoading && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground text-sm">Eşleşen hisse bulunamadı.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
