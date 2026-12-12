import { normalizeBistSymbol } from "@/lib/instruments";
import { canValueTryPortfolio } from "@/lib/portfolio-policy";
import { LocalDataNotice } from "@/components/LocalDataNotice";
import { MarketDataStatus } from "@/components/MarketDataStatus";
import type { MarketQuote } from "@/lib/market-feed";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, PageHeader } from "@/components/AppShell";
import { usePortfolio } from "@/lib/storage";
import { useServerFn } from "@tanstack/react-start";
import { fetchSingleStock, fetchStockHistory } from "@/lib/ai.functions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2, Plus, Download } from "lucide-react";
import { useMemo, useState } from "react";
import { SECTOR_MAP } from "@/lib/market-data";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { calcVolatility } from "@/lib/ml.engine";
import {
  formatDecimalFixed,
  formatPercentChangeFixed,
  multiplyDecimalText,
  subtractDecimal,
  subtractDecimalText,
  sumDecimalTexts,
} from "@/lib/decimal";

export const Route = createFileRoute("/portfoy")({
  head: () => ({
    meta: [
      { title: "Portföyüm — stockbear" },
      {
        name: "description",
        content:
          "Portföyünüzü takip edin, kâr/zarar analizi yapın, sektör dağılımı görüntüleyin.",
      },
      { property: "og:title", content: "Portföyüm — stockbear" },
    ],
  }),
  component: PortfoyPage,
});

const PIE_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#84cc16",
  "#f97316",
  "#6366f1",
];

const EMPTY_PRICES: Record<string, MarketQuote> = {};

function PortfoyPage() {
  const { items, add, remove, storage } = usePortfolio();
  const [formError, setFormError] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ symbol: "", lots: "", avgPrice: "" });
  const fetchSingle = useServerFn(fetchSingleStock);

  const priceClient = useQueryClient();
  const priceKey = ["portfolio-prices", items.map((i) => i.symbol).join(",")];
  type Prices = {
    quotes: Record<string, MarketQuote>;
    unavailableSymbols: string[];
  };
  const priceQuery = useQuery({
    queryKey: priceKey,
    enabled: items.length > 0,
    queryFn: async (): Promise<Prices> => {
      const results = await Promise.allSettled(
        items.map((item) => fetchSingle({ data: { symbol: item.symbol } })),
      );
      const quotes: Record<string, MarketQuote> = {
        ...priceClient.getQueryData<Prices>(priceKey)?.quotes,
      };
      const unavailableSymbols: string[] = [];
      let successes = 0;
      results.forEach((result, i) => {
        if (result.status === "fulfilled") {
          quotes[items[i].symbol] = result.value;
          successes++;
        } else unavailableSymbols.push(items[i].symbol);
      });
      if (!successes) throw new Error("Portföy fiyatları alınamadı.");
      return { quotes, unavailableSymbols };
    },
    staleTime: 60_000,
    refetchInterval: 120_000,
    retry: false,
  });
  const livePrices = priceQuery.data?.quotes ?? EMPTY_PRICES;
  const allPricesAvailable =
    storage.ready &&
    storage.issue?.kind !== "invalid" &&
    storage.issue?.kind !== "unavailable" &&
    canValueTryPortfolio(items, livePrices) &&
    !priceQuery.isError &&
    !priceQuery.data?.unavailableSymbols.length;

  const fetchHistory = useServerFn(fetchStockHistory);
  const { data: histories = {} } = useQuery({
    queryKey: ["portfolio-histories", items.map((i) => i.symbol).join(",")],
    queryFn: async () => {
      const result: Record<string, number[]> = {};
      for (const item of items) {
        try {
          const h = await fetchHistory({
            data: { symbol: item.symbol, range: "3mo" },
          });
          if (h && h.length > 0)
            result[item.symbol] = h.map((d: { close: number }) => d.close);
        } catch (e) {
          console.warn("History fetch error:", item.symbol, e);
        }
      }
      return result;
    },
    staleTime: 300_000,
    throwOnError: false,
  });

  const rows = useMemo(
    () =>
      items.map((it) => {
        const supported = Boolean(normalizeBistSymbol(it.symbol));
        const quote = livePrices[it.symbol];
        const currency = quote?.currency;
        const livePrice =
          supported && currency === "TRY" ? quote?.price : undefined;
        const price = livePrice || it.avgPrice;
        const priceExact = livePrice === undefined
          ? String(it.avgPrice)
          : quote?.decimalText?.regularMarketPrice ?? String(livePrice);
        const valueExact = multiplyDecimalText(priceExact, it.lots);
        const avgPriceExact = it.avgPriceText ?? String(it.avgPrice);
        const costExact = multiplyDecimalText(avgPriceExact, it.lots);
        const plExact = subtractDecimalText(valueExact, costExact);
        const value = Number(valueExact);
        const cost = Number(costExact);
        const pl = subtractDecimal(valueExact, costExact);
        const plPctExact = formatPercentChangeFixed(costExact, valueExact, 8) ?? "0";
        const plPct = Number(plPctExact);
        return {
          ...it,
          price,
          priceExact,
          avgPriceExact,
          value,
          valueExact,
          cost,
          costExact,
          pl,
          plExact,
          plPct,
          plPctExact,
          supported,
          currency,
          hasLivePrice: !!livePrice,
        };
      }),
    [items, livePrices],
  );

  const exactTotals = {
    valueExact: sumDecimalTexts(rows.map((row) => row.valueExact)),
    costExact: sumDecimalTexts(rows.map((row) => row.costExact)),
    plExact: sumDecimalTexts(rows.map((row) => row.plExact)),
  };
  const totals = {
    ...exactTotals,
    value: Number(exactTotals.valueExact),
    cost: Number(exactTotals.costExact),
    pl: Number(exactTotals.plExact),
  };
  const totalPctExact = formatPercentChangeFixed(totals.costExact, totals.valueExact) ?? "0.00";
  const totalPct = Number(totalPctExact);

  const sectorData = useMemo(() => {
    const map: Record<string, number> = {};
    rows.forEach((r) => {
      const sector = SECTOR_MAP[r.symbol] || "Diğer";
      map[sector] = (map[sector] || 0) + r.value;
    });
    return Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [rows]);

  const riskMetrics = useMemo(() => {
    if (
      rows.length === 0 ||
      rows.some(
        (row) => !histories[row.symbol] || histories[row.symbol].length < 50,
      )
    )
      return null;
    const totalValue = rows.reduce((s, r) => s + r.value, 0);
    const weights = rows.map((r) => r.value / totalValue);
    const volatilities = rows.map((r) => {
      const closes = histories[r.symbol];
      return calcVolatility(closes);
    });
    const portfolioVolatility = weights.reduce(
      (s, w, i) => s + w * volatilities[i],
      0,
    );
    const maxPos = rows.reduce(
      (max, r) => (r.value > max.value ? r : max),
      rows[0],
    );
    return { portfolioVolatility, maxPos };
  }, [rows, histories]);

  const exportCsv = () => {
    if (!allPricesAvailable) return;
    const header = "Hisse,Adet,Ort. Maliyet,Güncel Fiyat,Değer,K/Z,K/Z %\n";
    const rows_csv = rows
      .map(
        (r) =>
          `${r.symbol},${r.lots},${formatDecimalFixed(r.avgPriceExact, 2)},${formatDecimalFixed(r.priceExact, 2)},${formatDecimalFixed(r.valueExact, 2)},${formatDecimalFixed(r.plExact, 2)},${formatDecimalFixed(r.plPctExact, 2)}`,
      )
      .join("\n");
    const total = `\nToplam,,,,${formatDecimalFixed(totals.valueExact, 2)},${formatDecimalFixed(totals.plExact, 2)},${formatDecimalFixed(totalPctExact, 2)}`;
    const blob = new Blob([header + rows_csv + total], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `portfoy-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adding) return;
    setFormError("");
    const symbol = normalizeBistSymbol(form.symbol);
    if (!symbol) {
      setFormError(
        "Portföy şu anda yalnızca TRY fiyatlı BIST hisselerini destekliyor. Dövizli varlık eklenemez.",
      );
      return;
    }
    setAdding(true);
    try {
      const quote = await fetchSingle({ data: { symbol } });
      if (quote.currency !== "TRY")
        throw new Error(
          "Fiyatın para birimi TRY değil; kur dönüşümü olmadan eklenemez.",
        );
      if (
        add({
          symbol,
          lots: Number(form.lots),
          avgPrice: Number(form.avgPrice),
          avgPriceText: form.avgPrice,
        })
      )
        setForm({ symbol: "", lots: "", avgPrice: "" });
    } catch {
      setFormError(
        "TRY fiyatı doğrulanamadı. Pozisyon eklenmedi; tekrar deneyin.",
      );
    } finally {
      setAdding(false);
    }
  };

  return (
    <AppShell>
      <LocalDataNotice status={storage} label="Portföy" />
      <PageHeader
        title="Portföyüm"
        subtitle="Pozisyonlarınızı takip edin, kâr/zarar analizi yapın."
        action={
          rows.length > 0 ? (
            <button
              disabled={!allPricesAvailable}
              onClick={exportCsv}
              className="bg-secondary border border-border rounded-lg px-4 py-2 text-sm inline-flex items-center gap-2 hover:border-primary/40"
            >
              <Download className="w-4 h-4" /> CSV İndir
            </button>
          ) : undefined
        }
      />

      {items.length > 0 && (
        <MarketDataStatus
          {...priceQuery}
          hasData={Object.keys(livePrices).length > 0}
          unavailableSymbols={priceQuery.data?.unavailableSymbols}
          asOf={
            Object.values(livePrices)
              .map((q) => q.asOf)
              .sort()[0]
          }
          onRetry={() => priceQuery.refetch()}
          label="En eski portföy fiyat zamanı"
        />
      )}
      {!allPricesAvailable && (
        <p className="text-sm text-muted-foreground">
          Tüm fiyatlar yenilenemediği için toplam değer, kâr/zarar ve risk
          hesapları gösterilmiyor.
        </p>
      )}
      <div className="grid md:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Toplam Değer</div>
          <div className="text-2xl font-bold mt-1">
            {allPricesAvailable
              ? `${totals.value.toLocaleString("tr-TR", { maximumFractionDigits: 0 })} TL`
              : "—"}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Maliyet</div>
          <div className="text-2xl font-bold mt-1">
            {rows.every((r) => r.supported)
              ? `${totals.cost.toLocaleString("tr-TR", { maximumFractionDigits: 0 })} TL`
              : "—"}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Kâr / Zarar</div>
          <div
            className={`text-2xl font-bold mt-1 ${totals.pl >= 0 ? "text-[color:var(--success)]" : "text-destructive"}`}
          >
            {allPricesAvailable
              ? `${totals.pl >= 0 ? "+" : ""}${totals.pl.toLocaleString("tr-TR", { maximumFractionDigits: 0 })} TL`
              : "—"}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Getiri</div>
          <div
            className={`text-2xl font-bold mt-1 ${totalPct >= 0 ? "text-[color:var(--success)]" : "text-destructive"}`}
          >
            {allPricesAvailable
              ? `${totalPct >= 0 ? "+" : ""}${totalPct.toFixed(2)}%`
              : "—"}
          </div>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Yalnızca TRY fiyatlı BIST hisseleri desteklenir. Kur dönüşümü yapılmaz.
      </p>
      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
      <form
        onSubmit={submit}
        className="rounded-xl border border-border bg-card p-4 flex flex-wrap gap-3 items-end"
      >
        <div className="flex-1 min-w-0">
          <label htmlFor="pfSymbol" className="text-xs text-muted-foreground">
            Hisse (Örn: THYAO)
          </label>
          <input
            id="pfSymbol"
            value={form.symbol}
            onChange={(e) =>
              setForm({ ...form, symbol: e.target.value.toUpperCase() })
            }
            className="w-full mt-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm uppercase"
          />
        </div>
        <div className="flex-1 min-w-0">
          <label htmlFor="pfLots" className="text-xs text-muted-foreground">
            Adet
          </label>
          <input
            id="pfLots"
            type="number"
            value={form.lots}
            onChange={(e) => setForm({ ...form, lots: e.target.value })}
            className="w-full mt-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <div className="flex-1 min-w-0">
          <label htmlFor="pfPrice" className="text-xs text-muted-foreground">
            Ort. Maliyet (TL)
          </label>
          <input
            id="pfPrice"
            type="number"
            step="any"
            value={form.avgPrice}
            onChange={(e) => setForm({ ...form, avgPrice: e.target.value })}
            className="w-full mt-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <button
          disabled={adding}
          type="submit"
          className="bg-primary text-primary-foreground rounded-lg px-4 py-2 text-sm font-medium hover:bg-primary/90 inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Pozisyon Ekle
        </button>
      </form>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[700px]">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b border-border">
                <th className="text-left p-3 font-normal">Hisse</th>
                <th className="text-right font-normal">Adet</th>
                <th className="text-right font-normal">Ort. Maliyet</th>
                <th className="text-right font-normal">Güncel Fiyat</th>
                <th className="text-right font-normal">Değer</th>
                <th className="text-right font-normal">K/Z</th>
                <th className="text-right font-normal pr-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.symbol}
                  className="border-b border-border hover:bg-secondary/40"
                >
                  <td className="p-3">
                    <Link
                      to="/analiz"
                      search={{ symbol: r.symbol }}
                      className="font-semibold hover:text-primary"
                    >
                      {r.symbol}
                    </Link>
                  </td>
                  <td className="text-right">{r.lots}</td>
                  <td className="text-right">
                    {r.supported
                      ? `${formatDecimalFixed(r.avgPriceExact, 2)} TL`
                      : "Para birimi bilinmiyor"}
                  </td>
                  <td className="text-right">
                    <span
                      className={r.hasLivePrice ? "" : "text-muted-foreground"}
                    >
                      {r.hasLivePrice
                        ? `${r.priceExact.replace(".", ",")} TL`
                        : r.currency && r.currency !== "TRY"
                          ? `${livePrices[r.symbol].price.toFixed(2)} ${r.currency} (toplama dahil değil)`
                          : !r.supported
                            ? "Desteklenmeyen varlık"
                            : "Alınamadı"}
                    </span>
                    {r.hasLivePrice && (
                      <span className="ml-1 w-1.5 h-1.5 rounded-full bg-[color:var(--success)] inline-block" />
                    )}
                  </td>
                  <td className="text-right font-medium">
                    {r.hasLivePrice
                      ? `${r.value.toLocaleString("tr-TR", { maximumFractionDigits: 0 })} TL`
                      : "—"}
                  </td>
                  <td
                    className={`text-right ${r.pl >= 0 ? "text-[color:var(--success)]" : "text-destructive"}`}
                  >
                    {r.hasLivePrice ? (
                      <>
                        {r.pl >= 0 ? "+" : ""}
                        {r.pl.toLocaleString("tr-TR", {
                          maximumFractionDigits: 0,
                        })}{" "}
                        TL{" "}
                        <span className="text-xs">
                          ({r.plPct >= 0 ? "+" : ""}
                          {r.plPct.toFixed(2)}%)
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="text-right pr-3">
                    <button
                      onClick={() => remove(r.symbol)}
                      className="text-muted-foreground hover:text-destructive"
                      aria-label={`${r.symbol} pozisyonunu kaldır`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="p-8 text-center text-muted-foreground text-sm"
                  >
                    {!storage.ready
                      ? "Yerel kayıtlar yükleniyor…"
                      : storage.issue
                        ? "Kayıtlar okunamadı; yukarıdaki uyarıyı inceleyin."
                        : "Portföyünüz boş. Yukarıdan pozisyon ekleyin."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {rows.length > 0 && allPricesAvailable && (
        <>
          {/* Sektör Dağılımı */}
          <div className="rounded-xl border border-border bg-card p-5">
            <h2 className="text-lg font-bold mb-4">Sektör Dağılımı</h2>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sectorData}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    dataKey="value"
                    label={({ name, percent }) =>
                      `${name} ${(percent * 100).toFixed(0)}%`
                    }
                  >
                    {sectorData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) =>
                      value.toLocaleString("tr-TR", {
                        maximumFractionDigits: 0,
                      }) + " TL"
                    }
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Risk Metrikleri */}
          {riskMetrics && (
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="text-lg font-bold mb-4">Risk Metrikleri</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="rounded-lg border border-border bg-secondary/40 p-4">
                  <div className="text-xs text-muted-foreground">
                    Ağırlıklı yıllık volatilite (yaklaşık)
                  </div>
                  <div className="text-xl font-bold mt-1">
                    %{riskMetrics.portfolioVolatility.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-secondary/40 p-4">
                  <div className="text-xs text-muted-foreground">
                    Sharpe Oranı
                  </div>
                  <div className="text-xl font-bold mt-1">Hesaplanmıyor</div>
                </div>
                <div className="rounded-lg border border-border bg-secondary/40 p-4">
                  <div className="text-xs text-muted-foreground">
                    Toplam Pozisyon Sayısı
                  </div>
                  <div className="text-xl font-bold mt-1">{rows.length}</div>
                </div>
                <div className="rounded-lg border border-border bg-secondary/40 p-4">
                  <div className="text-xs text-muted-foreground">
                    En Büyük Pozisyon
                  </div>
                  <div className="text-xl font-bold mt-1">
                    {riskMetrics.maxPos.symbol}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {riskMetrics.maxPos.value.toLocaleString("tr-TR", {
                      maximumFractionDigits: 0,
                    })}{" "}
                    TL
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Benchmark */}
          <div className="rounded-xl border border-border bg-card p-5">
            <h2 className="text-lg font-bold mb-2">
              Benchmark Karşılaştırması
            </h2>
            <p className="text-sm text-muted-foreground">
              Karşılaştırma hesaplanamıyor: işlem tarihleri ve nakit hareketleri
              tutulmadığı için aynı döneme ait portföy getirisi yok. Yukarıdaki
              getiri yalnızca girilen maliyete göredir.
            </p>
          </div>
        </>
      )}
    </AppShell>
  );
}
