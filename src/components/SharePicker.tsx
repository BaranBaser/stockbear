import { useState } from "react";
import { useAssetSearch } from "@/hooks/use-asset-search";
import { assetLabels, type Asset, type AssetKind } from "@/lib/asset-catalog";

export function SharePicker({
  label,
  onSelect,
  onAsset,
  unavailable = "Bu ekranın işlemleri şu anda yalnızca BIST paylarını destekliyor.",
}: {
  label: string;
  onSelect?: (symbol: string) => void;
  onAsset?: (asset: Asset) => void;
  unavailable?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<AssetKind>();
  const [page, setPage] = useState(0);
  const [unsupported, setUnsupported] = useState<Asset>();
  const result = useAssetSearch(query, kind, page, 12, open);

  function pick(asset: Asset) {
    setOpen(false);
    setUnsupported(!onAsset && asset.kind !== "bist_pay" ? asset : undefined);
    if (onAsset) onAsset(asset);
    else if (asset.kind === "bist_pay") onSelect?.(asset.symbol);
  }

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap gap-2">
        <input aria-label={label} placeholder="Ad, sembol veya ISIN ara"
          className="min-w-0 flex-1 rounded-lg border border-border bg-secondary px-3 py-2 text-sm"
          value={query} onFocus={() => setOpen(true)}
          onChange={(event) => { setQuery(event.target.value); setPage(0); setOpen(true); }}
          onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }} />
        <select aria-label="Varlık türü" value={kind ?? ""}
          className="max-w-full rounded-lg border border-border bg-secondary p-2 text-sm"
          onChange={(event) => { setKind(event.target.value as AssetKind || undefined); setPage(0); setOpen(true); }}>
          <option value="">Tümü</option>
          {Object.entries(assetLabels).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
      </div>
      {open && <div className="rounded-lg border border-border bg-card p-2 text-sm">
        {result.isError && <p role="alert">Katalog alınamadı.</p>}
        {result.isPending && <p role="status">Katalog yükleniyor…</p>}
        {result.data?.total === 0 && <p role="status">Sonuç bulunamadı.</p>}
        <ul className="max-h-56 overflow-auto divide-y divide-border">
          {result.data?.rows.map((asset) => <li key={asset.id}>
            <button type="button" onClick={() => pick(asset)}
              className="w-full break-words rounded p-2 text-left hover:bg-secondary">
              <strong>{asset.symbol}</strong> · {asset.name}
              <span className="block text-xs text-muted-foreground">
                {[assetLabels[asset.kind], asset.market, asset.currency, asset.subtype].filter(Boolean).join(" · ")}
              </span>
            </button>
          </li>)}
        </ul>
        <div className="flex flex-wrap gap-3 p-2">
          {page > 0 && <button type="button" onClick={() => setPage(page - 1)}>Önceki</button>}
          {result.data && (page + 1) * 12 < result.data.total &&
            <button type="button" onClick={() => setPage(page + 1)}>Sonraki</button>}
          <button type="button" className="ml-auto" onClick={() => setOpen(false)}>Kapat</button>
        </div>
      </div>}
      {unsupported && <p role="status" className="break-words text-sm text-muted-foreground">
        {unsupported.symbol} · {assetLabels[unsupported.kind]}. {unavailable}
      </p>}
    </div>
  );
}
