import { normalizeBistSymbol } from "@/lib/instruments";
import {
  INITIAL_CASH,
  initialSimulation,
  simulationReducer,
  simulationSeries,
  simulationValue,
} from "@/lib/simulation";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell, PageHeader, Sparkline } from "@/components/AppShell";
import { stocks, findStock } from "@/lib/market-data";
import { Play, RotateCcw, Beaker } from "lucide-react";
import { useState, useReducer } from "react";
import { SharePicker } from "@/components/SharePicker";
import { CatalogHistory } from "@/components/CatalogHistory";
import type { Asset } from "@/lib/asset-catalog";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { readCatalogAsset } from "@/lib/asset-catalog.functions";

export const Route = createFileRoute("/simulasyon")({
  validateSearch: (search: Record<string, unknown>) => ({
    asset: typeof search.asset === "string" && search.asset.length <= 160 ? search.asset : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Simülasyon — stockbear" },
      {
        name: "description",
        content: "Gerçek para riski olmadan alım-satım pratiği yapın.",
      },
      { property: "og:title", content: "Simülasyon — stockbear" },
    ],
  }),
  component: SimPage,
});

function SimPage() {
  const { asset: assetId } = Route.useSearch();
  const navigate = Route.useNavigate();
  const read = useServerFn(readCatalogAsset);
  const selected = useQuery({
    queryKey: ["catalog-asset", assetId],
    queryFn: () => read({ data: assetId! }),
    enabled: Boolean(assetId),
  });
  const asset = selected.data;
  const setAsset = (entry: Asset) => void navigate({ search: { asset: entry.id } });
  const [mode, setMode] = useState<"history" | "practice">("history");
  return <AppShell>
    <PageHeader title="Simülasyon" subtitle="Yatırım araçlarının fiyat geçmişini inceleyin veya alım satım pratiği yapın." />
    <div className="flex flex-wrap gap-2" aria-label="Simülasyon modu">
      <button type="button" aria-pressed={mode === "history"} className="rounded-lg border border-border px-3 py-2 aria-pressed:border-primary" onClick={() => setMode("history")}>Fiyat geçmişi</button>
      <button type="button" aria-pressed={mode === "practice"} className="rounded-lg border border-border px-3 py-2 aria-pressed:border-primary" onClick={() => setMode("practice")}>Alım satım pratiği</button>
    </div>
    {mode === "history" && <div className="space-y-3">
      <SharePicker label="Simülasyon için yatırım aracı ara" onAsset={setAsset} />
      {assetId && !asset && <p role="status">{selected.isPending ? "Yatırım aracı yükleniyor…" : "Yatırım aracı bulunamadı."}</p>}
      {asset && <CatalogHistory key={asset.id} asset={asset} />}
    </div>}
    <div hidden={mode !== "practice"} className="space-y-4"><PracticeSimulation /></div>
  </AppShell>;
}

function PracticeSimulation() {
  const [state, dispatch] = useReducer(
    simulationReducer,
    undefined,
    initialSimulation,
  );
  const { balance, day, portfolio, trades, error } = state;
  const initialBalance = INITIAL_CASH;
  const [symbol, setSymbol] = useState("THYAO");
  const [lots, setLots] = useState("10");
  const stock = findStock(symbol);
  const priceHistory = simulationSeries(symbol, day);
  const currentPrice = priceHistory.at(-1)!;
  const totalPortfolioValue = simulationValue(state);
  const netWorth = balance + totalPortfolioValue;
  const returnPct = ((netWorth - initialBalance) / initialBalance) * 100;
  const buy = () =>
    dispatch({ type: "trade", side: "AL", symbol, lots: Number(lots) });
  const sell = () =>
    dispatch({ type: "trade", side: "SAT", symbol, lots: Number(lots) });
  const nextDay = () => dispatch({ type: "next" });
  const reset = () => dispatch({ type: "reset" });

  return (
    <>
      <PageHeader
        title="Simülasyon"
        subtitle="Sabit, kurgusal fiyat senaryosu ile pratik yapın. Canlı piyasa fiyatı değildir; komisyon ve vergi içermez."
        action={
          <button
            onClick={reset}
            className="bg-secondary border border-border rounded-lg px-4 py-2 text-sm inline-flex items-center gap-2 hover:border-primary/40"
          >
            <RotateCcw className="w-4 h-4" /> Sıfırla
          </button>
        }
      />

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid md:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Nakit</div>
          <div className="text-2xl font-bold mt-1">
            {balance.toLocaleString("tr-TR", { maximumFractionDigits: 0 })} TL
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Portföy Değeri</div>
          <div className="text-2xl font-bold mt-1">
            {totalPortfolioValue.toLocaleString("tr-TR", {
              maximumFractionDigits: 0,
            })}{" "}
            TL
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Net Değer</div>
          <div className="text-2xl font-bold mt-1">
            {netWorth.toLocaleString("tr-TR", { maximumFractionDigits: 0 })} TL
          </div>
        </div>
        <div className="rounded-xl border border-primary/30 bg-card p-4">
          <div className="text-xs text-muted-foreground">
            Getiri (Gün {day})
          </div>
          <div
            className={`text-2xl font-bold mt-1 ${returnPct >= 0 ? "text-[color:var(--success)]" : "text-destructive"}`}
          >
            {returnPct >= 0 ? "+" : ""}
            {returnPct.toFixed(2)}%
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-border bg-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-xs text-muted-foreground">{stock?.name}</div>
              <div className="text-2xl font-bold">
                {symbol} — {currentPrice.toFixed(2)} TL
              </div>
            </div>
            <button
              onClick={nextDay}
              className="bg-primary text-primary-foreground rounded-lg px-4 py-2 text-sm font-medium inline-flex items-center gap-2 hover:bg-primary/90"
            >
              <Play className="w-4 h-4" /> Sonraki Gün
            </button>
          </div>
          <Sparkline
            data={priceHistory}
            color={
              currentPrice >= priceHistory[0]
                ? "oklch(0.72 0.19 145)"
                : "oklch(0.65 0.22 25)"
            }
            height={200}
            width={600}
          />
        </div>

        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Beaker className="w-4 h-4 text-primary" />
            <div className="font-semibold text-sm">İşlem Yap</div>
          </div>
          <div>
            <label
              htmlFor="simSymbol"
              className="text-xs text-muted-foreground"
            >
              Hisse
            </label>
            <select
              id="simSymbol"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="w-full mt-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm"
            >
              {stocks.filter(s => normalizeBistSymbol(s.symbol)).map((s) => (
                <option key={s.symbol}>{s.symbol}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="simLots" className="text-xs text-muted-foreground">
              Adet
            </label>
            <input
              id="simLots"
              type="number"
              min="1"
              step="1"
              value={lots}
              onChange={(e) => setLots(e.target.value)}
              className="w-full mt-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="text-xs text-muted-foreground">
            Toplam:{" "}
            <span className="font-semibold text-foreground">
              {(currentPrice * (Number(lots) || 0)).toLocaleString("tr-TR", {
                maximumFractionDigits: 0,
              })}{" "}
              TL
            </span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={buy}
              className="flex-1 bg-[color:var(--success)]/20 text-[color:var(--success)] rounded-lg py-2 text-sm font-semibold hover:bg-[color:var(--success)]/30"
            >
              AL
            </button>
            <button
              onClick={sell}
              className="flex-1 bg-destructive/20 text-destructive rounded-lg py-2 text-sm font-semibold hover:bg-destructive/30"
            >
              SAT
            </button>
          </div>
          {portfolio[symbol] && (
            <div className="text-xs text-muted-foreground pt-2 border-t border-border">
              Elinizde:{" "}
              <span className="font-semibold text-foreground">
                {portfolio[symbol].lots} adet
              </span>{" "}
              (ort. {portfolio[symbol].avg.toFixed(2)} TL)
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card">
        <div className="p-4 border-b border-border font-semibold text-sm">
          İşlem Geçmişi
        </div>
        <div className="max-h-80 overflow-y-auto">
          <table className="w-full text-sm">
            <tbody>
              {trades.slice(0, 20).map((t, i) => (
                <tr key={i} className="border-b border-border">
                  <td className="p-3 text-muted-foreground text-xs">
                    Gün {t.day}
                  </td>
                  <td className="font-semibold">{t.symbol}</td>
                  <td>
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded ${t.type === "AL" ? "bg-[color:var(--success)]/20 text-[color:var(--success)]" : "bg-destructive/20 text-destructive"}`}
                    >
                      {t.type}
                    </span>
                  </td>
                  <td className="text-right">{t.lots} adet</td>
                  <td className="text-right pr-3">{t.price.toFixed(2)} TL</td>
                </tr>
              ))}
              {trades.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="p-8 text-center text-muted-foreground text-sm"
                  >
                    Henüz işlem yapılmadı.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
