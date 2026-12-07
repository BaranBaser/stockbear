import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { AppShell, PageHeader } from "./AppShell";
import { SharePicker } from "./SharePicker";
import { compareCatalogAssets } from "@/lib/asset-catalog.functions";
import { normalizeCommonCloses } from "@/lib/returns";

const colors = ["#38bdf8", "#fbbf24", "#a78bfa", "#4ade80"];

export function CatalogComparison({ ids, onChange, onExit }: {
  ids: string[];
  onChange: (ids: string[]) => void;
  onExit: () => void;
}) {
  const compare = useServerFn(compareCatalogAssets);
  const result = useQuery({
    queryKey: ["catalog-comparison", ids],
    queryFn: () => compare({ data: ids }),
    enabled: ids.length > 0,
    staleTime: 60_000,
  });
  const entries = result.data ?? [];
  const ready = entries.flatMap(({ id, history }) => history.status === "ready" ? [{ id, points: history.points }] : []);
  const rows = normalizeCommonCloses(ready);
  const first = rows[0];
  const last = rows.at(-1);

  return <AppShell>
    <PageHeader title="Çoklu Varlık Karşılaştırması" subtitle="Her seri kendi para biriminde, ortak ilk kapanış 100 olacak şekilde gösterilir."
      action={<button type="button" className="rounded-lg border border-border px-3 py-2 text-sm" onClick={onExit}>Hisse radarına dön</button>} />
    {ids.length < 4 && <SharePicker label="Karşılaştırma için yatırım aracı ara" onAsset={(asset) => {
      if (!ids.includes(asset.id)) onChange([...ids, asset.id]);
    }} />}
    {ids.length > 0 && result.isPending && <p role="status">Fiyat geçmişleri yükleniyor…</p>}
    {result.isError && <p role="alert">Karşılaştırma verileri alınamadı. <button onClick={() => void result.refetch()} className="underline">Yeniden dene</button></p>}
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {ids.map((id) => {
        const entry = entries.find((item) => item.id === id);
        const label = entry?.asset?.symbol ?? id;
        const value = last?.values[id];
        return <article key={id} className="min-w-0 space-y-1 rounded-lg border border-border bg-card p-3 break-words">
          <button type="button" className="float-right ml-2 text-xs underline" onClick={() => onChange(ids.filter((item) => item !== id))} aria-label={label + " kaldır"}>Kaldır</button>
          <h2 className="font-semibold">{label}</h2>
          {entry?.asset && <p className="text-xs text-muted-foreground">{entry.asset.name} · {entry.asset.market} · {entry.asset.currency ?? "—"}</p>}
          {entry?.history.status === "ready" && <p className="text-sm">
            Son kapanış {entry.asset?.kind === "endeks"
              ? `${entry.history.points.at(-1)!.close.toLocaleString("tr-TR")} puan`
              : entry.history.points.at(-1)!.close.toLocaleString("tr-TR", { style: "currency", currency: entry.history.currency })}
          </p>}
          {typeof value === "number" && <p className="text-sm">Ortak dönemde yerel getiri {((value - 100) / 100).toLocaleString("tr-TR", { style: "percent", maximumFractionDigits: 2 })}</p>}
          {entry && entry.history.status !== "ready" && <p className="text-sm text-muted-foreground">{entry.history.status === "unsupported" ? "Bağlı fiyat geçmişi yok." : "Kaynak geçerli fiyat geçmişi döndürmedi."}</p>}
        </article>;
      })}
    </div>
    {first && last ? <section aria-label="Normalize performans" className="min-w-0 rounded-xl border border-border bg-card p-4">
      <h2 className="font-semibold">Normalize performans</h2>
      <p className="mb-3 text-xs text-muted-foreground">{first.date} → {last.date} · {rows.length} ortak işlem günü · Yahoo Finance günlük kapanışları. Kur dönüşümü yapılmaz.</p>
      <ResponsiveContainer width="100%" height={280} minWidth={0}>
        <LineChart data={rows} margin={{ left: 0, right: 12 }}>
          <XAxis dataKey="date" minTickGap={34} tick={{ fontSize: 11 }} />
          <YAxis width={42} tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
          <Tooltip /><Legend />
          {ready.map(({ id }, i) => <Line key={id} dataKey={(row) => row.values[id]} name={entries.find((item) => item.id === id)?.asset?.symbol ?? id}
            stroke={colors[i]} strokeWidth={2} dot={false} />)}
        </LineChart>
      </ResponsiveContainer>
    </section> : <p className="text-sm text-muted-foreground">Performans grafiği için aynı günlere ait kapanışı bulunan en az iki varlık gerekir.</p>}
  </AppShell>;
}
