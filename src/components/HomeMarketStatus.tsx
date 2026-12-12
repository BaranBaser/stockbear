import { useEffect, useState } from "react";
import { BIST_HOLIDAY_SOURCE, bistCalendarDay, istanbulCalendarDay, type BistCalendarDay } from "@/lib/bist-calendar";
import {
  AlertTriangle,
  ChevronDown,
  CircleAlert,
  Info,
  RefreshCw,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type FeedState = {
  dataUpdatedAt: number;
  hasData: boolean;
  isLoading: boolean;
  isError: boolean;
};

type Props = {
  provider?: string;
  stocks: FeedState;
  indexes: FeedState;
  oldestStockPrice?: string;
  indexPrices: { name: string; asOf: string }[];
  missingSymbols: string[];
  isRefreshing: boolean;
  onRefresh: () => void;
};

const istanbulTime = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "short",
  timeStyle: "medium",
  timeZone: "Europe/Istanbul",
});

function IstanbulTime({ value }: { value: string | number }) {
  const date = new Date(value);
  return <time dateTime={date.toISOString()}>{istanbulTime.format(date)}</time>;
}

function FeedUpdate({ label, feed }: { label: string; feed: FeedState }) {
  return (
    <div className="market-status-metric">
      <span>{label}</span>
      <strong>
        {feed.dataUpdatedAt > 0 ? (
          <IstanbulTime value={feed.dataUpdatedAt} />
        ) : feed.isLoading ? (
          "Yükleniyor…"
        ) : (
          "—"
        )}
      </strong>
    </div>
  );
}

export function HomeMarketStatus({
  provider,
  stocks,
  indexes,
  oldestStockPrice,
  indexPrices,
  missingSymbols,
  isRefreshing,
  onRefresh,
}: Props) {
  const [calendar, setCalendar] = useState<BistCalendarDay>();
  useEffect(() => {
    const refresh = () => setCalendar(bistCalendarDay(istanbulCalendarDay(Date.now())));
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const calendarLabel = calendar?.kind === "closed"
    ? calendar.reason === "holiday" ? "Tatil · kapalı" : "Hafta sonu · kapalı"
    : calendar?.kind === "half-day" ? "Yarım gün · 13:00 kapanış"
    : calendar?.kind === "trading-day" ? "İşlem günü · seans durumu belirsiz" : "Takvim doğrulanmadı";
  const issues = [
    { label: "Hisse verileri", feed: stocks },
    { label: "Endeks ve kur verileri", feed: indexes },
  ].filter(({ feed }) => feed.isError || (!feed.isLoading && !feed.hasData));
  const preview = missingSymbols.slice(0, 5);
  const remaining = missingSymbols.length - preview.length;

  return (
    <section className="market-status" aria-label="Piyasa veri durumu">
      <div className="market-status-bar">
        <div className="market-status-metric market-status-session">
          <span>BIST pay piyasası takvimi</span>
          <strong>
            <span className="market-status-dot" aria-hidden="true" /> {calendarLabel}
          </strong>
        </div>
        {calendar && calendar.kind !== "unverified" && <a className="sr-only focus:not-sr-only" href={BIST_HOLIDAY_SOURCE}>Borsa İstanbul takvim kaynağı</a>}
        <FeedUpdate label="Hisseler · Son güncelleme" feed={stocks} />
        <div className="market-status-provider">
          <span>{provider ?? "Yahoo Finance"}</span>
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="market-status-info"
                aria-label="Veri kaynağı ve fiyat zamanı ayrıntıları"
              >
                <Info aria-hidden="true" />
              </button>
            </PopoverTrigger>
            <PopoverContent
              className="market-status-popover"
              align="center"
              sideOffset={8}
              aria-label="Veri ayrıntıları"
            >
              <p>
                Gecikme durumu ve süresi sağlayıcı sözleşmesiyle doğrulanmadı;
                verinin canlı olduğu varsayılmamalıdır. Saatler İstanbul
                saatidir. Son güncelleme başarılı sorgu zamanıdır.
              </p>
              <p>
                Sağlayıcının uygulamaya döndürdüğü veride BIST seans durumu yer
                almıyor.
              </p>
              {(oldestStockPrice || indexPrices.length > 0) && (
                <dl>
                  {oldestStockPrice && (
                    <div>
                      <dt>En eski hisse fiyatı</dt>
                      <dd>
                        <IstanbulTime value={oldestStockPrice} />
                      </dd>
                    </div>
                  )}
                  {indexPrices.map(({ name, asOf }) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>
                        <IstanbulTime value={asOf} />
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </PopoverContent>
          </Popover>
        </div>
        <FeedUpdate label="Endeks ve kurlar · Son güncelleme" feed={indexes} />
        <button
          type="button"
          className="market-status-refresh"
          onClick={onRefresh}
          disabled={isRefreshing}
        >
          <RefreshCw
            className={isRefreshing ? "animate-spin" : undefined}
            aria-hidden="true"
          />
          <span>{isRefreshing ? "Yenileniyor…" : "Yenile"}</span>
        </button>
      </div>
      <span className="sr-only" role="status">
        {isRefreshing ? "Piyasa verisi yenileniyor." : ""}
      </span>
      {issues.length > 0 && (
        <div className="market-status-issues" role="alert">
          {issues.map(({ label, feed }) => (
            <p key={label}>
              <CircleAlert aria-hidden="true" />
              <span>
                <strong>
                  {label} {feed.hasData ? "yenilenemedi." : "alınamadı."}
                </strong>
                {feed.hasData && " Son başarılı veriler gösteriliyor."}
              </span>
            </p>
          ))}
        </div>
      )}
      {missingSymbols.length > 0 && (
        <details className="market-status-missing">
          <summary>
            <AlertTriangle aria-hidden="true" />
            <strong>Alınamayan hisseler ({missingSymbols.length})</strong>
            <span className="market-status-missing-preview">
              {preview.join(", ")}
              {remaining > 0 && ` +${remaining}`}
            </span>
            <ChevronDown className="market-status-chevron" aria-hidden="true" />
          </summary>
          <div className="market-status-missing-detail">
            <p>{missingSymbols.join(", ")}</p>
            <p>Önceki kayıtlar kendi fiyat zamanlarıyla gösterilir.</p>
          </div>
        </details>
      )}
    </section>
  );
}
