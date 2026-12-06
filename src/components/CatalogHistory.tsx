import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Sparkline } from "@/components/AppShell";
import { assetLabels, type Asset } from "@/lib/asset-catalog";
import { readAssetHistory } from "@/lib/asset-catalog.functions";

const ranges = { "1mo": "1 ay", "3mo": "3 ay", "6mo": "6 ay", "1y": "1 yıl", "2y": "2 yıl", "5y": "5 yıl" } as const;

export function CatalogHistory({ asset }: { asset: Asset }) {
  const [range, setRange] = useState<keyof typeof ranges>("6mo");
  const load = useServerFn(readAssetHistory);
  const history = useQuery({
    queryKey: ["catalog-history", asset.id, range],
    queryFn: () => load({ data: { id: asset.id, range } }),
    staleTime: 60_000,
  });
  const data = history.data;
  return <section aria-label="Seçili yatırım aracı" className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4">
    <h2 className="break-words font-semibold">{asset.symbol} · {asset.name}</h2>
    <p className="text-sm text-muted-foreground">{[assetLabels[asset.kind], asset.market, asset.currency].filter(Boolean).join(" · ")}</p>
    {asset.providerSymbol && <label className="flex flex-wrap items-center gap-2 text-sm">
      Fiyat geçmişi
      <select value={range} onChange={(event) => setRange(event.target.value as keyof typeof ranges)}
        className="rounded-lg border border-border bg-secondary p-2">
        {Object.entries(ranges).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>}
    {history.isPending && <p role="status">Fiyat geçmişi sorgulanıyor…</p>}
    {data?.status === "unsupported" && <p role="status">Bu varlık için doğrulanmış fiyat geçmişi kaynağı bağlı değil.</p>}
    {(history.isError || data?.status === "unavailable") && <p role="status">Kaynak geçerli fiyat geçmişi döndürmedi.</p>}
    {data?.status === "ready" && <>
      <p className="text-sm">{data.points.at(-1)?.close.toLocaleString("tr-TR", { style: "currency", currency: data.currency })} · {data.points.at(-1)?.date.slice(0, 10)}</p>
      <div className="w-full max-w-xl">
        <Sparkline data={data.points.map(({ close }) => close)} color="var(--primary)" height={130} width={500} />
      </div>
      <p className="text-xs text-muted-foreground">{data.source} · Günlük kapanış serisi. Temettü, kupon ve kur dönüşümü hesaplanmaz.</p>
    </>}
  </section>;
}
