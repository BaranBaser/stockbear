import { MarketDataStatus } from "@/components/MarketDataStatus";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, useRef, useMemo, useEffect } from "react";
import { FileImage, FileText, Loader2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { AppShell, PageHeader } from "@/components/AppShell";
import { StockbearBrand } from "@/components/StockbearBrand";
import { fetchStockHistory } from "@/lib/ai.functions";
import {
  runAIEngine,
  findSupportResistance,
  type EngineResult,
} from "@/lib/ml.engine";
import { stocks, SECTOR_MAP } from "@/lib/market-data";
import { normalizeReportColors } from "@/lib/report-colors";
import { useLivePrice } from "@/lib/useLivePrice";
import { reportIndicatorDirection, reportPageSlices, reportProjection } from "@/lib/report-projection";

export const Route = createFileRoute("/rapor")({
  head: () => ({
    meta: [
      { title: "Rapor Üretici — stockbear" },
      {
        name: "description",
        content:
          "Hisse analiz raporları oluşturun, PNG veya PDF olarak indirin.",
      },
      { property: "og:title", content: "Rapor Üretici — stockbear" },
    ],
  }),
  component: RaporPage,
});

function RaporPage() {
  const [symbol, setSymbol] = useState("THYAO");
  const reportRef = useRef<HTMLDivElement>(null);
  const [generating, setGenerating] = useState(false);

  const quote = useLivePrice(symbol);
  const { price, changePercent, isLoading: priceLoading, hasData } = quote;
  const fetchHistory = useServerFn(fetchStockHistory);

  const {
    data: history = [],
    isLoading: historyLoading,
    isError: historyError,
  } = useQuery({
    queryKey: ["stock-history", symbol, "6mo"],
    queryFn: () => fetchHistory({ data: { symbol, range: "6mo" } }),
    retry: false,
    staleTime: 300_000,
    throwOnError: false,
  });

  const [report, setReport] = useState<{ symbol: string; history: typeof history; analysis: EngineResult } | null>(null);
  const analysis = report?.symbol === symbol && report.history === history ? report.analysis : null;
  const projection = analysis ? reportProjection(analysis, 20) : null;
  const baseCandle = history.find((candle) => candle.date === projection?.baseAsOf);
  const currency = quote.data?.currency ?? "—";
  const macdDirection = analysis ? reportIndicatorDirection(analysis.indicators.macd, analysis.indicators.macdSignal) : "neutral";
  const smaDirection = analysis ? reportIndicatorDirection(price, analysis.indicators.sma20) : "neutral";

  const isLoading = priceLoading || historyLoading;

  useEffect(() => {
    const inputs = history.filter((bar) => !bar.partial);
    if (inputs.length < 50) {
      setReport(null);
      return;
    }
    let cancelled = false;
    runAIEngine(inputs, symbol, 252, quote.data?.currency)
      .then((r) => {
        if (!cancelled) setReport({ symbol, history, analysis: r });
      })
      .catch(() => {
        if (!cancelled) setReport(null);
      });
    return () => {
      cancelled = true;
    };
  }, [history, symbol, quote.data?.currency]);

  const stockName = useMemo(
    () => stocks.find((s) => s.symbol === symbol)?.name || symbol,
    [symbol],
  );

  const sector = useMemo(() => {
    return SECTOR_MAP[symbol] || "Diğer";
  }, [symbol]);

  const priceHistory = useMemo(() => {
    return history.map((p: { close: number }) => p.close);
  }, [history]);

  const supportResistance = useMemo(() => {
    if (history.length < 10) return { supports: [], resistances: [] };
    const closes = history.map((p: { close: number }) => p.close);
    return findSupportResistance(closes);
  }, [history]);

  const generatePNG = async () => {
    if (
      !reportRef.current ||
      !analysis ||
      !hasData ||
      quote.isError ||
      historyError ||
      history.length < 50
    )
      return;
    setGenerating(true);
    try {
      const { default: html2canvas } = await import("html2canvas");
      const canvas = await html2canvas(reportRef.current, {
        backgroundColor: "#0f172a",
        scale: 2,
        onclone: normalizeReportColors,
      });
      const link = document.createElement("a");
      link.download = `stockbear-${symbol}-${new Date().toISOString().split("T")[0]}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch (err) {
      console.error(err);
      toast.error("PNG oluşturulurken hata oluştu.");
    }
    setGenerating(false);
  };

  const generatePDF = async () => {
    if (
      !reportRef.current ||
      !analysis ||
      !hasData ||
      quote.isError ||
      historyError ||
      history.length < 50
    )
      return;
    setGenerating(true);
    try {
      const { default: html2canvas } = await import("html2canvas");
      const canvas = await html2canvas(reportRef.current, {
        backgroundColor: "#0f172a",
        scale: 2,
        onclone: normalizeReportColors,
      });
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4", compress: true });
      const margin = 8;
      const pageWidth = pdf.internal.pageSize.getWidth() - margin * 2;
      const pageHeight = pdf.internal.pageSize.getHeight() - margin * 2;
      const slices = reportPageSlices(canvas.width, canvas.height, pageWidth, pageHeight);
      for (const [index, slice] of slices.entries()) {
        const page = document.createElement("canvas");
        page.width = canvas.width;
        page.height = slice.height;
        const context = page.getContext("2d");
        if (!context) throw new Error("PDF sayfası oluşturulamadı.");
        context.drawImage(canvas, 0, slice.top, canvas.width, slice.height, 0, 0, canvas.width, slice.height);
        if (index > 0) pdf.addPage();
        pdf.addImage(page, "PNG", margin, margin, pageWidth, pageWidth * slice.height / canvas.width);
      }
      pdf.save(
        `stockbear-${symbol}-${new Date().toISOString().split("T")[0]}.pdf`,
      );
    } catch (err) {
      console.error(err);
      toast.error("PDF oluşturulurken hata oluştu.");
    }
    setGenerating(false);
  };

  return (
    <AppShell>
      <MarketDataStatus {...quote} onRetry={() => quote.refetch()} />
      <PageHeader
        title="Rapor Üretici"
        subtitle="Profesyonel analiz raporları oluşturun ve indirin"
      />

      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex gap-1 bg-secondary/60 rounded-lg p-1">
          {["THYAO", "ASELS", "GARAN", "AKBNK", "KCHOL"].map((s) => (
            <button
              key={s}
              onClick={() => setSymbol(s)}
              className={`px-3 py-1.5 text-xs rounded-md font-medium transition-colors ${symbol === s ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {s}
            </button>
          ))}
        </div>
        <button
          onClick={generatePNG}
          disabled={
            generating ||
            isLoading ||
            !hasData ||
            !analysis ||
            quote.isError ||
            historyError ||
            history.length < 50
          }
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
        >
          {generating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileImage className="w-4 h-4" />
          )}
          PNG İndir
        </button>
        <button
          onClick={generatePDF}
          disabled={
            generating ||
            isLoading ||
            !hasData ||
            !analysis ||
            quote.isError ||
            historyError ||
            history.length < 50
          }
          className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50"
        >
          {generating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileText className="w-4 h-4" />
          )}
          PDF İndir
        </button>
      </div>

      {!hasData || historyError ? (
        <p className="p-6 text-muted-foreground">
          Rapor için geçerli fiyat ve geçmiş verisi gereklidir.
        </p>
      ) : isLoading ? (
        <div className="flex items-center justify-center h-64 text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin mr-2" /> Rapor
          hazırlanıyor...
        </div>
      ) : !analysis ? (
        <div className="flex items-center justify-center h-64 text-muted-foreground">
          <AlertCircle className="w-6 h-6 mr-2" /> Yeterli veri yok
        </div>
      ) : (
        <div
          ref={reportRef}
          className="rounded-xl overflow-hidden"
          style={{ background: "#0f172a" }}
        >
          {/* Header */}
          <div
            className="p-8 border-b border-white/10"
            style={{ background: "linear-gradient(135deg, #1e293b, #0f172a)" }}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="report-brand">
                  <StockbearBrand />
                  <span className="text-xs text-slate-400 font-semibold uppercase">Rapor</span>
                </div>
                <div className="text-3xl font-bold text-white mt-1">
                  {stockName} ({symbol})
                </div>
                <div className="text-sm text-slate-400 mt-1">
                  {sector} •{" "}
                  {new Date().toLocaleDateString("tr-TR", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </div>
              </div>
              <div className="text-right">
                <div className="text-4xl font-bold text-white">
                  {(quote.data?.decimalText?.regularMarketPrice ?? String(price)).replace(".", ",")} {currency}
                </div>
                <div
                  className={`text-lg font-semibold ${changePercent >= 0 ? "text-green-400" : "text-red-400"}`}
                >
                  {changePercent >= 0 ? "+" : ""}
                  {String(changePercent).replace(".", ",")}%
                </div>
                <div className="text-xs text-slate-400">
                  Son fiyat: {quote.asOf && <time dateTime={quote.asOf}>{quote.asOf}</time>}
                </div>
              </div>
            </div>
          </div>

          {/* AI Signal */}
          <div className="p-8 border-b border-white/10">
            <div className="text-xs text-slate-400 font-semibold tracking-widest uppercase mb-4">
              AI Karar Motoru
            </div>
            <div className="flex items-center gap-8">
              <div
                className={`text-5xl font-black ${analysis.decision === "AL" ? "text-green-400" : analysis.decision === "SAT" ? "text-red-400" : "text-yellow-400"}`}
              >
                {analysis.decision}
              </div>
              <div className="flex-1">
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-3 rounded-lg bg-white/5">
                    <div className="text-xs text-slate-400">Teknik puan</div>
                    <div className="text-xl font-bold text-white">
                      {analysis.signalScore.toFixed(0)} / 100
                    </div>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-white/5">
                    <div className="text-xs text-slate-400">Hedef (20 seans)</div>
                    <div className="text-xl font-bold text-white">
                      {projection ? String(projection.target).replace(".", ",") + " " + currency : "—"}
                    </div>
                  </div>
                  <div className="text-center p-3 rounded-lg bg-white/5">
                    <div className="text-xs text-slate-400">Tabana göre getiri</div>
                    <div
                      className={`text-xl font-bold ${(projection?.returnPercent ?? 0) >= 0 ? "text-green-400" : "text-red-400"}`}
                    >
                      {projection ? (projection.returnPercent >= 0 ? "+" : "") + String(projection.returnPercent).replace(".", ",") + "%" : "—"}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {projection && <div className="border-b border-white/10 px-8 py-3 text-sm text-slate-300">
            Tahmin tabanı: {(baseCandle?.decimalText?.close ?? String(projection.basePrice)).replace(".", ",")} {currency}
            {projection.baseAsOf && <> · <time dateTime={projection.baseAsOf}>{projection.baseAsOf}</time></>}
          </div>}

          {/* Price chart */}
          <div className="p-8 border-b border-white/10">
            <div className="text-xs text-slate-400 font-semibold tracking-widest uppercase mb-4">
              Son 6 Ay Fiyat Grafiği
            </div>
            <svg
              width="100%"
              height="120"
              viewBox={`0 0 ${priceHistory.length * 3} 120`}
              preserveAspectRatio="none"
            >
              <polyline
                points={priceHistory
                  .map((v: number, i: number) => {
                    const min = Math.min(...priceHistory);
                    const max = Math.max(...priceHistory);
                    const range = max - min || 1;
                    return `${i * 3},${120 - ((v - min) / range) * 100}`;
                  })
                  .join(" ")}
                fill="none"
                stroke={changePercent >= 0 ? "#22c55e" : "#ef4444"}
                strokeWidth="1.5"
              />
            </svg>
          </div>

          {/* Support/Resistance */}
          <div className="p-8 border-b border-white/10">
            <div className="text-xs text-slate-400 font-semibold tracking-widest uppercase mb-4">
              Temel Seviyeler
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {supportResistance.supports.map((s: number, i: number) => (
                <div
                  key={`s${i}`}
                  className="text-center p-3 rounded-lg bg-green-500/10 border border-green-500/20"
                >
                  <div className="text-xs text-green-400">Destek {i + 1}</div>
                  <div className="text-lg font-bold text-white">
                    {s.toFixed(2)}
                  </div>
                </div>
              ))}
              {supportResistance.resistances.map((r: number, i: number) => (
                <div
                  key={`r${i}`}
                  className="text-center p-3 rounded-lg bg-red-500/10 border border-red-500/20"
                >
                  <div className="text-xs text-red-400">Direnç {i + 1}</div>
                  <div className="text-lg font-bold text-white">
                    {r.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Technicals */}
          <div className="p-8 border-b border-white/10">
            <div className="text-xs text-slate-400 font-semibold tracking-widest uppercase mb-4">
              Teknik İndikatörler
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-3 rounded-lg bg-white/5">
                <div className="text-xs text-slate-400">RSI (14)</div>
                <div className="text-lg font-bold text-white">
                  {analysis.indicators.rsi.toFixed(1)}
                </div>
                <div
                  className={`text-xs font-medium ${analysis.indicators.rsi > 70 ? "text-red-400" : analysis.indicators.rsi < 30 ? "text-green-400" : "text-slate-400"}`}
                >
                  {analysis.indicators.rsi > 70
                    ? "Aşırı Alım"
                    : analysis.indicators.rsi < 30
                      ? "Aşırı Satım"
                      : "Nötr"}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-white/5">
                <div className="text-xs text-slate-400">MACD</div>
                <div
                  className={`text-lg font-bold ${macdDirection === "above" ? "text-green-400" : macdDirection === "below" ? "text-red-400" : "text-slate-300"}`}
                >
                  {analysis.indicators.macd.toFixed(2)}
                </div>
                <div className="text-xs text-slate-400">
                  {macdDirection === "above" ? "Yükseliş" : macdDirection === "below" ? "Düşüş" : "Nötr"}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-white/5">
                <div className="text-xs text-slate-400">SMA 20</div>
                <div className="text-lg font-bold text-white">
                  {analysis.indicators.sma20.toFixed(2)}
                </div>
                <div
                  className={`text-xs font-medium ${smaDirection === "above" ? "text-green-400" : smaDirection === "below" ? "text-red-400" : "text-slate-300"}`}
                >
                  {smaDirection === "above" ? "Üzerinde" : smaDirection === "below" ? "Altında" : "Nötr"}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-white/5">
                <div className="text-xs text-slate-400">Volatilite</div>
                <div className="text-lg font-bold text-white">
                  {analysis.volatility.toFixed(1)}%
                </div>
                <div
                  className={`text-xs font-medium ${analysis.volatility > 25 ? "text-yellow-400" : "text-green-400"}`}
                >
                  {analysis.volatility > 25 ? "Yüksek" : "Normal"}
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-6 text-center" style={{ background: "#1e293b" }}>
            <div className="text-xs text-slate-500">
              Bu rapor stockbear AI tarafından otomatik olarak oluşturulmuştur.
              Yatırım tavsiyesi değildir.
            </div>
            <div className="text-xs text-slate-600 mt-1">
              Oluşturulma: {new Date().toLocaleString("tr-TR")}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
