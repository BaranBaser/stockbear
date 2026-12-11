import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { scanCatalogSignals } from "@/lib/asset-catalog.functions";
import { assetLabels, type AssetKind } from "@/lib/asset-catalog";

const universes = {
  all: "Tüm katalog", bist_pay: "BIST", nasdaq: "Nasdaq", nyse: "NYSE",
  us_hisse: "ABD hisseleri", byf: "BYF / ETF", metal: "Değerli metaller",
  eurobond: "Eurobond", doviz: "Forex", kripto: "Kripto", fon: "Fonlar",
  endeks: "Endeksler", emtia: "Emtia",
} satisfies Record<AssetKind | "all" | "nasdaq" | "nyse", string>;
type Universe = keyof typeof universes;
const states = {
  unsupported: "Yöntem veya veri eşlemesi yok",
  unavailable: "Sağlayıcı verisi alınamadı",
  insufficient: "Yetersiz geçmiş (en az 50 mum)",
};
const field = "min-w-0 rounded-lg border border-border bg-secondary px-3 py-2 text-sm";

export function AiAnalysisTable() {
  const [universe, setUniverse] = useState<Universe>("bist_pay");
  const [query, setQuery] = useState("");
  const [decision, setDecision] = useState("all");
  const [request, setRequest] = useState<{ universe: Universe; query: string; page: number }>();
  const result = useQuery({
    queryKey: ["catalog-signals", request],
    queryFn: () => scanCatalogSignals({ data: request! }),
    enabled: Boolean(request),
    staleTime: 30_000,
    retry: false,
  });
  const data = result.data;
  const loaded = data?.results.filter(({ status }) => status === "ready").length ?? 0;
  const rows = data?.results.filter((row) => decision === "all" ||
    (row.status === "ready" ? row.signal.decision === decision : row.status === decision));

  return <section aria-label="Sinyal Analizi" className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4">
    <h2 className="text-lg font-semibold">Sinyal Analizi</h2>
    <p className="text-xs text-muted-foreground">
      Sayfa başına 12 katalog kaydı. Son kapanışlarla hafif teknik yöntem kullanılır. Tekil AI model tahminleri ayrı hesaplanır.
    </p>
    <form className="flex flex-wrap gap-2" onSubmit={(event) => {
      event.preventDefault();
      if (request?.universe === universe && request.query === query.trim() && request.page === 0) void result.refetch();
      else setRequest({ universe, query: query.trim(), page: 0 });
    }}>
      <select className={field} aria-label="Tarama evreni" value={universe} onChange={(event) => setUniverse(event.target.value as Universe)}>
        {Object.entries(universes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      <input className={field} aria-label="Tarama sembolü veya adı" placeholder="Sembol veya ad (isteğe bağlı)"
        maxLength={120} value={query} onChange={(event) => setQuery(event.target.value)} />
      <button className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50" disabled={result.isFetching}>Tara</button>
      <select className={field} aria-label="Sinyal sonucu" value={decision} onChange={(event) => setDecision(event.target.value)}>
        <option value="all">Tüm sonuçlar</option>
        {["AL", "SAT", "BEKLE"].map((label) => <option key={label}>{label}</option>)}
        {Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </form>
    {result.isFetching && <p role="status" className="text-sm">Katalog sayfası taranıyor…</p>}
    {result.isError && <p role="alert" className="text-sm">Tarama tamamlanamadı. Aynı sayfayı yeniden deneyebilirsin.</p>}
    {request && <nav className="flex flex-wrap gap-3 text-sm" aria-label="Tarama sayfaları">
      <button className="underline disabled:opacity-40" type="button" disabled={request.page === 0 || result.isFetching}
        onClick={() => setRequest({ ...request, page: request.page - 1 })}>Önceki sayfa</button>
      <button className="underline disabled:opacity-40" type="button" disabled={result.isFetching} onClick={() => void result.refetch()}>Bu sayfayı yeniden tara</button>
      <button className="underline disabled:opacity-40" type="button" disabled={!data?.hasNext || result.isFetching}
        onClick={() => setRequest({ ...request, page: request.page + 1 })}>Sonraki sayfa</button>
    </nav>}
    {request && data && <>
      <p className="text-xs text-muted-foreground">{universes[request.universe]} · {data.total} katalog kaydı · Sayfa {data.page + 1} · Bu sayfada {loaded}/{data.results.length} hesaplandı.</p>
      {!rows?.length ? <p className="text-sm">Bu filtreyle gösterilecek kayıt yok.</p> : <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-muted-foreground"><tr><th className="py-2 pr-4">Varlık</th><th className="pr-4">Karar</th><th className="pr-4">Son kapanış</th><th>Veri</th></tr></thead>
          <tbody className="divide-y divide-border">{rows.map((row) => <tr key={row.asset.id}>
            <td className="min-w-40 py-2 pr-4">
              <Link className="inline-block hover:text-primary" to="/analiz" search={{ asset: row.asset.id }}>
                <strong className="text-primary underline">{row.asset.symbol}</strong>
                <span className="block text-xs">{row.asset.name}</span>
              </Link>
              <span className="block text-xs">{row.asset.market} · {assetLabels[row.asset.kind]}</span>
            </td>
            {row.status === "ready" ? <>
              <td className="pr-4"><strong>{row.signal.decision}</strong><span className="block text-xs">{row.signal.rawScore} puan · ham {row.signal.rawDecision}</span></td>
              <td className="whitespace-nowrap pr-4">{row.signal.currentPrice.toLocaleString("tr-TR")} {row.asset.currency}{row.signal.unit && ` / ${row.signal.unit}`}</td>
              <td className="text-xs">{row.signal.asOf.slice(0, 10)} · {row.signal.source}<br />{row.signal.candles} mum · {row.signal.indicatorsCount} gösterge</td>
            </> : <td colSpan={3} className="text-sm text-muted-foreground">{states[row.status]}</td>}
          </tr>)}</tbody>
        </table>
      </div>}
    </>}
  </section>;
}
