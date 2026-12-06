import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { assetLabels, type AssetKind } from "@/lib/asset-catalog";
import { readCatalogAsset } from "@/lib/asset-catalog.functions";
import { useAssetSearch, useOpenAsset } from "@/hooks/use-asset-search";

export function AssetSearchResults({ query, selected }: { query: string; selected?: string }) {
  const [kind, setKind] = useState<AssetKind>();
  const [page, setPage] = useState(0);
  useEffect(() => { setPage(0); }, [query, kind]);
  const result = useAssetSearch(query, kind, page);
  const open = useOpenAsset();
  const read = useServerFn(readCatalogAsset);
  const detail = useQuery({
    queryKey: ["catalog-asset", selected],
    queryFn: () => read({ data: selected! }),
    enabled: Boolean(selected),
  });
  const asset = detail.data;
  const data = result.data;
  return (
    <section id="varlik-katalogu" aria-label="Yatırım aracı kataloğu" className="min-w-0 rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="asset-kind" className="text-sm">Varlık türü</label>
        <select id="asset-kind" value={kind ?? ""} onChange={(event) => {
          setKind(event.target.value as AssetKind || undefined);
          setPage(0);
        }} className="min-w-0 rounded-lg border border-border bg-secondary p-2 text-sm">
          <option value="">Tümü{data && " (" + Object.values(data.counts).reduce((a, b) => a + b, 0) + ")"}</option>
          {Object.entries(assetLabels).filter(([key]) => !data || data.counts[key] > 0).map(([key, label]) =>
            <option key={key} value={key}>{label}{data && " (" + data.counts[key] + ")"}</option>,
          )}
        </select>
        {data && <span className="text-xs text-muted-foreground">Nasdaq dizini: {data.nasdaqDate}</span>}
      </div>
      {selected && !asset && <p role="status">{detail.isPending ? "Ayrıntılar yükleniyor…" : "Varlık ayrıntıları alınamadı."}</p>}
      {asset && (
        <article className="rounded-lg border border-border p-3 space-y-2 break-words" aria-label="Varlık ayrıntıları">
          <h2 className="font-semibold">{asset.symbol} · {asset.name}</h2>
          <p className="text-sm">{assetLabels[asset.kind]} · {asset.market}{asset.currency && " · " + asset.currency}</p>
          {asset.subtype && <p className="text-sm">{asset.subtype}</p>}
          <Link to="/simulasyon" search={{ asset: asset.id }} className="inline-block rounded-md border border-border px-3 py-2 text-sm hover:bg-secondary">Simülasyon’da aç</Link>
          <a href={asset.source} target="_blank" rel="noreferrer" className="text-sm text-primary underline">Katalog kaynağı</a>
          {asset.date && <span className="ml-2 text-xs text-muted-foreground">{asset.date}</span>}
        </article>
      )}
      {result.isError && <p role="alert">Katalog alınamadı.</p>}
      {result.isLoading && <p role="status">Katalog yükleniyor…</p>}
      {data && (
        <>
          <p className="text-xs text-muted-foreground">{data.total} sonuç</p>
          <ul className="divide-y divide-border">
            {data.rows.map((row) => (
              <li key={row.id}>
                <button type="button" onClick={() => open(row)} className="w-full min-w-0 break-words rounded-md p-2 text-left text-sm hover:bg-secondary">
                  <strong>{row.symbol}</strong> · {row.name}
                  <span className="block text-xs text-muted-foreground">{assetLabels[row.kind]} · {row.market}{row.currency && " · " + row.currency}{row.subtype && " · " + row.subtype}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3 text-sm">
            <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="underline disabled:opacity-45">Önceki</button>
            <button type="button" disabled={(page + 1) * 24 >= data.total} onClick={() => setPage(page + 1)} className="underline disabled:opacity-45">Sonraki</button>
          </div>
        </>
      )}
    </section>
  );
}
