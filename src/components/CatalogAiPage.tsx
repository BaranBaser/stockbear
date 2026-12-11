import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { AppShell, PageHeader } from "./AppShell";
import { SharePicker } from "./SharePicker";
import { AiAnalysisResult } from "./AiAnalysisResult";
import { AiAnalysisTable } from "./AiAnalysisTable";
import { useCatalogAsset } from "@/hooks/use-asset-search";
import { analyzeCatalogAsset } from "@/lib/asset-catalog.functions";
import { supportsCatalogAI, type Asset } from "@/lib/asset-catalog";

export function CatalogAiPage({ id, onSelect, renderBacktest }: {
  id: string;
  onSelect: (asset: Asset) => void;
  renderBacktest: (asset: Asset) => ReactNode;
}) {
  const { data: asset, isPending } = useCatalogAsset(id);
  const [started, setStarted] = useState(false);
  const [showBacktest, setShowBacktest] = useState(false);
  const analyze = useServerFn(analyzeCatalogAsset);
  const result = useQuery({
    queryKey: ["catalog-ai", id],
    queryFn: () => analyze({ data: id }),
    enabled: started && Boolean(asset && supportsCatalogAI(asset)),
    staleTime: 300_000,
    retry: false,
  });
  const data = result.data;
  return <AppShell>
    <PageHeader title="AI Karar Motoru" subtitle="Günlük kapanışlardan kural tabanlı teknik değerlendirme ve model projeksiyonları." />
    <SharePicker label="AI için yatırım aracı seç" onAsset={onSelect} />
    {asset ? <section className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4">
      <h2 className="break-words font-semibold">{asset.symbol} · {asset.name}</h2>
      <p className="text-sm text-muted-foreground">{asset.market} · {asset.currency ?? "—"}</p>
      <Link to="/analiz" search={{ asset: id }} className="block text-sm underline">Varlık analizini aç</Link>
      {supportsCatalogAI(asset) ? <button type="button" className="rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
        disabled={result.isFetching} onClick={() => {
          if (started) void result.refetch();
          else setStarted(true);
        }}>Analizi başlat</button>
        : <p role="status">Bu varlık için desteklenen teknik yöntem veya doğrulanmış fiyat eşlemesi yok.</p>}
    </section> : <p role="status">{isPending ? "Varlık yükleniyor…" : "Katalog kaydı bulunamadı."}</p>}
    {(result.isError || data?.status === "unavailable") && <p role="alert">Yeterli geçerli günlük fiyat verisi alınamadı.</p>}
    {data?.status === "ready" && <p className="text-sm text-muted-foreground">
      {data.source} · {data.asOf.slice(0, 10)} · {data.samples} tamamlanmış günlük mum · {data.analysis.currency}.
      {" "}Fiyat birimi: {data.unit ?? "—"}. Volatilite: yılda {data.sessionsPerYear} günlük gözlem varsayımı.
      Temettü ve kur etkisi hesaplanmaz. Tahminler işlem tavsiyesi değildir.
    </p>}
    {(result.isFetching || data?.status === "ready") && <AiAnalysisResult
      analysis={data?.status === "ready" ? data.analysis : null} isLoading={result.isFetching} shareCount={1}
    />}
    {asset && supportsCatalogAI(asset) && ["bist_pay", "us_hisse", "byf", "kripto"].includes(asset.kind) &&
      (showBacktest ? renderBacktest(asset) : <button type="button" className="rounded-lg border border-border px-3 py-2 text-sm"
        onClick={() => setShowBacktest(true)}>Geçmiş tahmin testini başlat</button>)}
    <AiAnalysisTable />
  </AppShell>;
}
