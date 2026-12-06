import { Link } from "@tanstack/react-router";
import { Star } from "lucide-react";
import { AppShell, PageHeader } from "./AppShell";
import { CatalogHistory } from "./CatalogHistory";
import { SharePicker } from "./SharePicker";
import { useCatalogAsset } from "@/hooks/use-asset-search";
import { useWatchlist } from "@/lib/storage";
import { supportsCatalogAI, type Asset } from "@/lib/asset-catalog";

export function CatalogToolPage({ id, onSelect, mode }: {
  id: string;
  onSelect: (asset: Asset) => void;
  mode: "analysis" | "chart";
}) {
  const { data: asset, isPending } = useCatalogAsset(id);
  const watch = useWatchlist();
  const watched = watch.has(id);
  return (
    <AppShell>
      <PageHeader title={mode === "analysis" ? "Varlık Analizi" : "Teknik Grafik"}
        subtitle="Katalog kaydı ve kaynak tarafından sağlanan günlük kapanışlar." />
      <SharePicker label="Yatırım aracı seç" onAsset={onSelect} />
      {asset ? <>
        <div className="flex flex-wrap gap-2">
          {supportsCatalogAI(asset) && <Link to="/ai" search={{ asset: id }} className="rounded-lg border border-border px-3 py-2 text-sm">AI analizini aç</Link>}
          {mode === "analysis"
            ? <Link className="rounded-lg border border-border px-3 py-2 text-sm" to="/grafik" search={{ asset: id, symbol: undefined }}>Grafiği aç</Link>
            : <Link className="rounded-lg border border-border px-3 py-2 text-sm" to="/analiz" search={{ asset: id }}>Analizi aç</Link>}
          <button type="button" className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm"
            disabled={!watch.storage.ready || Boolean(watch.storage.issue)} onClick={() => watch.toggle(id)} aria-pressed={watched}>
            <Star size={15} /> {watched ? "Takipten çıkar" : "Takibe ekle"}
          </button>
        </div>
        <CatalogHistory key={id} asset={asset} />
      </> : <p role="status">{isPending ? "Varlık yükleniyor…" : "Katalog kaydı bulunamadı."}</p>}
    </AppShell>
  );
}
