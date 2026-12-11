import { LocalDataNotice } from "@/components/LocalDataNotice";
import { MarketDataStatus } from "@/components/MarketDataStatus";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, PageHeader, Sparkline } from "@/components/AppShell";
import { SharePicker } from "@/components/SharePicker";
import { useCatalogAsset } from "@/hooks/use-asset-search";
import { assetLabels, assetPriceUnit } from "@/lib/asset-catalog";
import { readAssetQuote } from "@/lib/asset-catalog.functions";
import { findStock } from "@/lib/market-data";
import { useWatchlist } from "@/lib/storage";
import { useServerFn } from "@tanstack/react-start";
import { fetchStockHistory } from "@/lib/ai.functions";
import { useQuery } from "@tanstack/react-query";
import { useLivePrice } from "@/lib/useLivePrice";
import { Star, Plus, X } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/takip")({
  head: () => ({
    meta: [
      { title: "Takip Listem — stockbear" },
      { name: "description", content: "Beğendiğiniz hisseleri takip edin, sağlayıcı fiyatlarını izleyin." },
      { property: "og:title", content: "Takip Listem — stockbear" },
    ],
  }),
  component: TakipPage,
});

function WatchlistCard({ symbol, onToggle }: { symbol: string; onToggle: () => void }) {
  const quote = useLivePrice(symbol);
  const { price, changePercent, volume, isLoading, hasData } = quote;
  const staticStock = findStock(symbol);
  const fetchHistory = useServerFn(fetchStockHistory);

  const { data: sparklineData = [], isError: historyError } = useQuery({
    queryKey: ["sparkline", symbol],
    queryFn: async () => (await fetchHistory({ data: { symbol, range: "3mo" } })).map(h => h.close),
    retry: false,
    staleTime: 5 * 60 * 1000,
    throwOnError: false,
  });

  const finalPrice = price;
  const finalChange = changePercent;
  const finalVolume = volume;

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between">
        <div>
          <Link to="/analiz" search={{ symbol }} className="inline-block font-bold text-lg hover:text-primary">
            {symbol}<span className="block text-xs font-normal text-muted-foreground">{staticStock?.name || symbol}</span>
          </Link>
        </div>
        <button onClick={onToggle} aria-label="Takipten çıkar" className="text-muted-foreground hover:text-destructive"><X className="w-4 h-4" /></button>
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <div className="text-2xl font-bold">{isLoading ? "…" : hasData ? `${finalPrice.toFixed(2)} TL` : "Fiyat alınamadı"}</div>
        <div className={`text-sm ${finalChange >= 0 ? "text-[color:var(--success)]" : "text-destructive"}`}>
          {hasData ? `${finalChange >= 0 ? "+" : ""}${finalChange.toFixed(2)}%` : "—"}
        </div>
        {!isLoading && hasData && !quote.isError && <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--success)] inline-block" />}
      </div>
      <MarketDataStatus {...quote} onRetry={() => quote.refetch()} />
      <div className="mt-3">
        {sparklineData.length > 1 ? <Sparkline
          data={sparklineData}
          color={finalChange >= 0 ? "oklch(0.72 0.19 145)" : "oklch(0.65 0.22 25)"}
          height={60}
        /> : <p className="text-xs text-muted-foreground">{historyError ? "Geçmiş verisi alınamadı." : "Grafik verisi bekleniyor."}</p>}
      </div>
      <div className="flex justify-between text-xs text-muted-foreground mt-3 pt-3 border-t border-border">
        <span>Hacim: {hasData && finalVolume !== null ? `${(finalVolume / 1e6).toFixed(1)} Mn lot` : "—"}</span>
        <span>F/K: Veri sağlanmıyor</span>
      </div>
    </div>
  );
}

function CatalogWatchCard({ id, remove }: { id: string; remove: () => void }) {
  const { data: asset, isPending } = useCatalogAsset(id);
  const fetchQuote = useServerFn(readAssetQuote);
  const result = useQuery({
    queryKey: ["analysis-quote", id],
    queryFn: () => fetchQuote({ data: id }),
    enabled: Boolean(asset?.providerSymbol),
    staleTime: 60_000,
    refetchInterval: 120_000,
    retry: false,
  });
  const quote = result.data?.status === "ready" ? result.data.quote : undefined;
  return <article className="min-w-0 rounded-xl border border-border bg-card p-4">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0 break-words">
        {asset ? <>
          <Link to="/analiz" search={{ asset: id }} className="font-bold hover:text-primary">{asset.symbol} · {asset.name}</Link>
          <p className="mt-1 text-xs text-muted-foreground">{[assetLabels[asset.kind], asset.market, asset.currency].filter(Boolean).join(" · ")}</p>
          {asset.providerSymbol ? <>
            {quote && <p className="font-semibold">{quote.price.toLocaleString("tr-TR")} {asset.kind === "endeks" ? "puan" : quote.currency}
              {assetPriceUnit(asset) === "troy ons" && " / troy ons"}</p>}
            <MarketDataStatus isLoading={result.isLoading} isFetching={result.isFetching}
              isError={result.isError || result.data?.status === "unavailable"} hasData={Boolean(quote)}
              asOf={quote?.asOf} onRetry={() => void result.refetch()} />
            <Link to="/grafik" search={{ asset: id }} className="mt-2 inline-block text-xs text-primary underline">Grafiği aç</Link>
          </> : <p className="mt-1 text-xs text-muted-foreground">Bağlı fiyat serisi yok.</p>}
        </> : <p role="status">{isPending ? "Katalog kaydı yükleniyor…" : `${id} · Eşleşme incelenmeli`}</p>}
      </div>
      <button type="button" aria-label={`${asset?.symbol ?? id} takipten çıkar`} onClick={remove} className="shrink-0 rounded-md p-1 hover:bg-secondary"><X size={16} /></button>
    </div>
  </article>;
}

function TakipPage() {
  const { list, toggle, storage } = useWatchlist();
  const [showAdd, setShowAdd] = useState(false);

  return (
    <AppShell>
      <LocalDataNotice status={storage} label="Takip listesi" showLocation />
      <PageHeader
        title="Takip Listem"
        subtitle="Favori yatırım araçlarınızı takip edin."
        action={<button onClick={() => setShowAdd(!showAdd)} className="bg-primary text-primary-foreground rounded-lg px-4 py-2 text-sm font-medium inline-flex items-center gap-2 hover:bg-primary/90"><Plus className="w-4 h-4" /> Yatırım aracı ekle</button>}
      />

      {showAdd && (
        <div className="rounded-xl border border-border bg-card p-4">
          <SharePicker label="Takip listesine yatırım aracı ekle" onAsset={(asset) => {
            const key = asset.kind === "bist_pay" ? asset.symbol : asset.id;
            if (!list.includes(key)) toggle(key);
          }} />
        </div>
      )}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((sym) => sym.includes(":")
          ? <CatalogWatchCard key={sym} id={sym} remove={() => toggle(sym)} />
          : <WatchlistCard key={sym} symbol={sym} onToggle={() => toggle(sym)} />)}
        {list.length === 0 && (
          <div className="col-span-full text-center py-16 text-muted-foreground">
            <Star className="w-8 h-8 mx-auto mb-3 opacity-50" />
            <p className="text-sm">{!storage.ready ? "Yerel kayıtlar yükleniyor…" : storage.issue ? "Kayıtlar okunamadı; yukarıdaki uyarıyı inceleyin." : "Takip listeniz boş. Yukarıdan bir yatırım aracı ekleyin."}</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
