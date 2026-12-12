import { alarmEvent, alarmQuoteIssue } from "@/lib/alarm-events";
import type { MarketQuote } from "@/lib/market-feed";
import { LocalDataNotice } from "@/components/LocalDataNotice";
import { MarketDataStatus } from "@/components/MarketDataStatus";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, PageHeader } from "@/components/AppShell";
import { useAlarms, useAlarmHistory } from "@/lib/storage";
import { useServerFn } from "@tanstack/react-start";
import { fetchSingleStock } from "@/lib/ai.functions";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  BellOff,
  Trash2,
  Plus,
  TrendingUp,
  TrendingDown,
  BellRing,
} from "lucide-react";
import { useState, useEffect } from "react";
import { compareDecimal, formatDecimalFixed, subtractDecimalText } from "@/lib/decimal";

export const Route = createFileRoute("/alarm")({
  head: () => ({
    meta: [
      { title: "Alarmlar — stockbear" },
      {
        name: "description",
        content:
          "Fiyat alarmları oluşturun, hedef fiyatlara ulaşıldığında bildirim alın.",
      },
      { property: "og:title", content: "Alarmlar — stockbear" },
    ],
  }),
  component: AlarmPage,
});

function AlarmPage() {
  const { alarms, add, remove, toggle, storage: alarmStorage } = useAlarms();
  const {
    entries: alarmHistory,
    claim: claimHistory,
    clear: clearHistory,
    storage: historyStorage,
  } = useAlarmHistory();
  const [form, setForm] = useState({
    symbol: "",
    type: "above" as "above" | "below",
    targetPrice: "",
  });
  const [formError, setFormError] = useState("");
  const fetchSingle = useServerFn(fetchSingleStock);
  const [hasAlarmLocks, setHasAlarmLocks] = useState<boolean>();
  const [notifPermission, setNotifPermission] =
    useState<typeof Notification.permission>("default");

  useEffect(() => {
    setHasAlarmLocks(Boolean(navigator.locks));
    if (typeof Notification !== "undefined") {
      setNotifPermission(Notification.permission);
    }
  }, []);

  const requestNotification = async () => {
    if (typeof Notification === "undefined") return;
    const result = await Notification.requestPermission();
    setNotifPermission(result);
  };

  const sendNotification = (title: string, body: string) => {
    if (
      typeof Notification !== "undefined" &&
      Notification.permission === "granted"
    ) {
      new Notification(title, { body, icon: "/favicon.ico" });
    }
  };

  const {
    data: priceFeed,
    isError: priceError,
    isLoading: priceLoading,
    refetch: refreshPrices,
  } = useQuery({
    queryKey: ["alarm-prices", alarms.map((a) => a.symbol).join(",")],
    queryFn: async () => {
      const quotes: Record<string, MarketQuote> = {};
      const failedSymbols: string[] = [];
      const uniqueSymbols = [
        ...new Set(alarms.filter((a) => a.active).map((a) => a.symbol)),
      ];
      const results = await Promise.allSettled(
        uniqueSymbols.map((symbol) => fetchSingle({ data: { symbol } })),
      );
      results.forEach((result, index) => {
        if (result.status === "fulfilled")
          quotes[uniqueSymbols[index]] = result.value;
        else failedSymbols.push(uniqueSymbols[index]);
      });
      if (uniqueSymbols.length && !Object.keys(quotes).length)
        throw new Error("Alarm fiyatları alınamadı.");
      return { quotes, failedSymbols };
    },
    staleTime: 60_000,
    refetchInterval: 120_000,
    enabled: alarms.length > 0,
    retry: false,
    throwOnError: false,
  });

  const livePrices = priceFeed?.quotes ?? {};
  const alarmsReadable =
    alarmStorage.ready &&
    alarmStorage.issue?.kind !== "invalid" &&
    alarmStorage.issue?.kind !== "unavailable";
  const historyReadable = historyStorage.ready && !historyStorage.issue;
  useEffect(() => {
    if (!alarmsReadable || !historyReadable || priceError || !priceFeed) return;
    let active = true;
    void (async () => {
      for (const alarm of alarms) {
        if (!active) break;
        const event = alarmEvent(alarm, priceFeed.quotes[alarm.symbol]);
        if (!event || !(await claimHistory(event))) continue;
        try {
          sendNotification(
            "stockbear Alarm: " + alarm.symbol,
            alarm.symbol + " fiyatı " + event.triggeredPriceText + " TRY · Hedef: " + event.targetPriceText + " TRY",
          );
        } catch (error) {
          console.warn("Tarayıcı bildirimi gönderilemedi.", error);
        }
      }
    })().catch((error) => console.warn("Alarm kaydı kilitlenemedi.", error));
    return () => { active = false; };
  }, [
    priceFeed,
    alarms,
    claimHistory,
    priceError,
    alarmsReadable,
    historyReadable,
  ]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const targetPriceText = form.targetPrice.trim();
    if (targetPriceText.length > 32 || !/^\d+(?:\.\d{1,12})?$/.test(targetPriceText) ||
      compareDecimal(targetPriceText, "0") <= 0) {
      setFormError("Hedef fiyatı sıfırdan büyük, en fazla 12 ondalık basamakla gir.");
      return;
    }
    const price = Number(targetPriceText);
    if (!Number.isFinite(price) || price <= 0) {
      setFormError("Hedef fiyat desteklenen aralığın dışında.");
      return;
    }
    if (
      add({
        symbol: form.symbol,
        type: form.type,
        targetPrice: price,
        targetPriceText,
        active: true,
      })
    ) {
      setForm({ symbol: "", type: "above", targetPrice: "" });
    }
  };

  const activeAlarms = alarms.filter((a) => a.active);
  const inactiveAlarms = alarms.filter((a) => !a.active);

  return (
    <AppShell>
      <LocalDataNotice status={alarmStorage} label="Alarmlar" />
      <LocalDataNotice status={historyStorage} label="Alarm geçmişi" />
      {hasAlarmLocks === false && <p role="status" className="text-sm text-muted-foreground">Bu tarayıcı güvenli alarm kaydını desteklemiyor. Alarm bildirimleri burada etkin değil.</p>}
      {alarms.length > 0 && (
        <MarketDataStatus
          isError={priceError}
          isLoading={priceLoading}
          hasData={Object.keys(livePrices).length > 0}
          asOf={
            Object.values(livePrices)
              .map((q) => q.asOf)
              .sort()[0]
          }
          unavailableSymbols={[...new Set(alarms.map((a) => a.symbol))].filter(
            (s) => !livePrices[s],
          )}
          onRetry={() => refreshPrices()}
        />
      )}
      <PageHeader
        title="Fiyat Alarmları"
        subtitle="Alarmlar yalnızca bu sayfa açıkken kontrol edilir; tarayıcı kapalıyken bildirim gönderilmez. Kayıtlar bu tarayıcıda saklanır. Yalnızca TRY ve son 36 saat içindeki fiyatlar kontrol edilir."
        action={
          typeof Notification !== "undefined" &&
          notifPermission !== "granted" ? (
            <button
              onClick={requestNotification}
              className="bg-secondary border border-border rounded-lg px-4 py-2 text-sm inline-flex items-center gap-2 hover:border-primary/40"
            >
              <BellRing className="w-4 h-4" /> Bildirimlere İzin Ver
            </button>
          ) : undefined
        }
      />

      <form
        onSubmit={submit}
        className="rounded-xl border border-border bg-card p-4 flex flex-wrap gap-3 items-end"
      >
        <div className="flex-1 min-w-0">
          <label
            htmlFor="alarmSymbol"
            className="text-xs text-muted-foreground"
          >
            Hisse
          </label>
          <input
            id="alarmSymbol"
            value={form.symbol}
            onChange={(e) =>
              setForm({ ...form, symbol: e.target.value.toUpperCase() })
            }
            placeholder="Örn: THYAO"
            className="w-full mt-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm uppercase"
          />
        </div>
        <div className="flex-1 min-w-0">
          <label htmlFor="alarmType" className="text-xs text-muted-foreground">
            Alarm Tipi
          </label>
          <select
            id="alarmType"
            value={form.type}
            onChange={(e) =>
              setForm({ ...form, type: e.target.value as "above" | "below" })
            }
            className="w-full mt-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm"
          >
            <option value="above">Fiyat Üzerine Çıkarsa</option>
            <option value="below">Fiyat Altına Düşerse</option>
          </select>
        </div>
        <div className="flex-1 min-w-0">
          <label
            htmlFor="alarmTarget"
            className="text-xs text-muted-foreground"
          >
            Hedef Fiyat (TL)
          </label>
          <input
            id="alarmTarget"
            type="number"
            step="any"
            value={form.targetPrice}
            onChange={(e) => { setFormError(""); setForm({ ...form, targetPrice: e.target.value }); }}
            placeholder="0.00"
            className="w-full mt-1 bg-secondary border border-border rounded-lg px-3 py-2 text-sm"
          />
          {formError && <p role="alert" className="mt-1 text-xs text-destructive">{formError}</p>}
        </div>
        <button
          type="submit"
          className="bg-primary text-primary-foreground rounded-lg px-4 py-2 text-sm font-medium hover:bg-primary/90 inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Alarm Ekle
        </button>
      </form>

      {activeAlarms.length > 0 && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Bell className="w-4 h-4 text-primary" />
              Aktif Alarmlar ({activeAlarms.length})
            </h3>
          </div>
          <div className="divide-y divide-border">
            {activeAlarms.map((a) => {
              const quote = livePrices[a.symbol];
              const issue = alarmQuoteIssue(quote);
              const livePrice = issue ? undefined : quote?.price;
              const livePriceText = issue ? undefined : quote?.decimalText?.regularMarketPrice ?? (livePrice === undefined ? undefined : String(livePrice));
              const targetPriceText = a.targetPriceText ?? String(a.targetPrice);
              const threshold = livePriceText ? compareDecimal(livePriceText, targetPriceText) : undefined;
              const reached = threshold !== undefined && (a.type === "above" ? threshold >= 0 : threshold <= 0);
              const triggered = Boolean(alarmEvent(a, quote));
              return (
                <div
                  key={a.id}
                  className={`flex items-center justify-between px-4 py-3 hover:bg-secondary/40 ${triggered ? "bg-primary/5" : ""}`}
                >
                  <div className="flex items-center gap-3">
                    <Link
                      to="/analiz"
                      search={{ symbol: a.symbol }}
                      className="font-semibold hover:text-primary"
                    >
                      {a.symbol}
                    </Link>
                    <span
                      className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${a.type === "above" ? "bg-[color:var(--success)]/10 text-[color:var(--success)]" : "bg-destructive/10 text-destructive"}`}
                    >
                      {a.type === "above" ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : (
                        <TrendingDown className="w-3 h-3" />
                      )}
                      {a.type === "above" ? "Üzeri" : "Altı"}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {targetPriceText.replace(".", ",")} TL
                    </span>
                    {issue && (
                      <span className="text-xs text-destructive">{issue}</span>
                    )}
                    {quote && (
                      <span className="text-xs text-muted-foreground">
                        {new Date(quote.asOf).toLocaleString("tr-TR", {
                          timeZone: "Europe/Istanbul",
                        })}
                      </span>
                    )}
                    {triggered && (
                      <span className="text-xs bg-primary/20 text-primary px-2 py-0.5 rounded-full font-medium">
                        Koşul sağlandı
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {livePrice && (
                      <span
                        className={`text-sm font-medium ${reached ? "text-[color:var(--success)]" : "text-destructive"}`}
                      >
                        {livePriceText!.replace(".", ",")} TL
                      </span>
                    )}
                    <button
                      onClick={() => toggle(a.id)}
                      aria-label="Alarmı devre dışı bırak"
                      className="text-muted-foreground hover:text-primary"
                    >
                      <BellOff className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => remove(a.id)}
                      aria-label="Alarmı sil"
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {inactiveAlarms.length > 0 && (
        <div className="rounded-xl border border-border bg-card overflow-hidden opacity-60">
          <div className="px-4 py-3 border-b border-border">
            <h3 className="font-semibold text-sm text-muted-foreground flex items-center gap-2">
              <BellOff className="w-4 h-4" />
              Pasif Alarmlar ({inactiveAlarms.length})
            </h3>
          </div>
          <div className="divide-y divide-border">
            {inactiveAlarms.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-muted-foreground">
                    {a.symbol}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {a.type === "above" ? "Üzeri" : "Altı"}{" "}
                      {(a.targetPriceText ?? String(a.targetPrice)).replace(".", ",")} TL
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { if (toggle(a.id)) void refreshPrices(); }}
                    aria-label="Alarmı etkinleştir"
                    className="text-muted-foreground hover:text-primary"
                  >
                    <Bell className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => remove(a.id)}
                    aria-label="Alarmı sil"
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {alarms.length === 0 && (
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <Bell className="w-8 h-8 mx-auto mb-3 text-muted-foreground opacity-50" />
          <p className="text-sm text-muted-foreground">
            {!alarmStorage.ready
              ? "Yerel kayıtlar yükleniyor…"
              : alarmStorage.issue
                ? "Alarm kayıtları okunamadı; yukarıdaki uyarıyı inceleyin."
                : "Henüz alarm eklenmemiş. Yukarıdan bir hisse için alarm ekleyin."}
          </p>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <BellRing className="w-4 h-4 text-primary" />
            Alarm Geçmişi
          </h3>
          {alarmHistory.length > 0 && (
            <button
              disabled={hasAlarmLocks !== true}
              onClick={() => { void clearHistory().catch((error) => console.warn("Alarm geçmişi temizlenemedi.", error)); }}
              className="text-xs text-muted-foreground hover:text-destructive"
            >
              Temizle
            </button>
          )}
        </div>
        {alarmHistory.length > 0 &&
          (() => {
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            const recentCount = alarmHistory.filter(
              (e) => new Date(e.triggeredAt) >= thirtyDaysAgo,
            ).length;
            return (
              <div className="px-4 py-2 border-b border-border flex flex-wrap gap-4 text-xs text-muted-foreground">
                <span>
                  Son 30 günde{" "}
                  <strong className="text-foreground">{recentCount}</strong>{" "}
                  alarm tetiklendi
                </span>
              </div>
            );
          })()}
        {alarmHistory.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Henüz tetiklenen alarm yok.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground border-b border-border">
                  <th className="text-left px-4 py-2 font-medium">Tarih</th>
                  <th className="text-left px-4 py-2 font-medium">Hisse</th>
                  <th className="text-left px-4 py-2 font-medium">Tür</th>
                  <th className="text-right px-4 py-2 font-medium">Hedef</th>
                  <th className="text-right px-4 py-2 font-medium">
                    Tetiklenen
                  </th>
                  <th className="text-right px-4 py-2 font-medium">Fark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {alarmHistory.slice(0, 20).map((entry) => {
                  const diff = subtractDecimalText(
                    entry.triggeredPriceText ?? String(entry.triggeredPrice),
                    entry.targetPriceText ?? String(entry.targetPrice),
                  );
                  const diffDirection = compareDecimal(diff, "0");
                  const isProfit =
                    entry.type === "above" ? diffDirection >= 0 : diffDirection <= 0;
                  return (
                    <tr key={entry.id} className="hover:bg-secondary/40">
                      <td className="px-4 py-2 text-muted-foreground">
                        {new Date(entry.triggeredAt).toLocaleDateString(
                          "tr-TR",
                          { day: "2-digit", month: "2-digit", year: "2-digit" },
                        )}{" "}
                        {new Date(entry.triggeredAt).toLocaleTimeString(
                          "tr-TR",
                          { hour: "2-digit", minute: "2-digit" },
                        )}
                      </td>
                      <td className="px-4 py-2 font-semibold">
                        {entry.symbol}
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${entry.type === "above" ? "bg-[color:var(--success)]/10 text-[color:var(--success)]" : "bg-destructive/10 text-destructive"}`}
                        >
                          {entry.type === "above" ? (
                            <TrendingUp className="w-3 h-3" />
                          ) : (
                            <TrendingDown className="w-3 h-3" />
                          )}
                          {entry.type === "above" ? "Üzeri" : "Altı"}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right">
                        {(entry.targetPriceText ?? String(entry.targetPrice)).replace(".", ",")} ₺
                      </td>
                      <td className="px-4 py-2 text-right font-medium">
                        {(entry.triggeredPriceText ?? String(entry.triggeredPrice)).replace(".", ",")} ₺
                      </td>
                      <td
                        className={`px-4 py-2 text-right font-medium ${isProfit ? "text-[color:var(--success)]" : "text-destructive"}`}
                      >
                        {diffDirection >= 0 ? "+" : ""}
                        {formatDecimalFixed(diff, 2).replace(".", ",")} ₺
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-4 text-center text-xs text-muted-foreground">
        Alarmlar bu tarayıcıda saklanır ve yalnızca bu sayfa açıkken kontrol
        edilir. Canlı fiyatlar Yahoo Finance tarafından sağlanır.
      </div>
    </AppShell>
  );
}
