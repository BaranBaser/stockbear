import type { HistoryPoint } from "@/lib/market-feed";

export function CandleDetails({ candle }: { candle: HistoryPoint }) {
  const values = [
    ["Açılış", candle.decimalText?.open ?? candle.open],
    ["Yüksek", candle.decimalText?.high ?? candle.high],
    ["Düşük", candle.decimalText?.low ?? candle.low],
    ["Kapanış", candle.decimalText?.close ?? candle.close],
    ["Hacim", candle.volumeMissing ? undefined : candle.decimalText?.volume ?? candle.volume],
  ];
  return (
    <div className="mb-2 flex flex-wrap gap-x-3 gap-y-1 break-all text-xs tabular-nums" role="status" aria-label="Seçili mum bilgileri">
      <time dateTime={candle.date}>Kaynak zamanı: {candle.date}</time>
      {candle.partial && <span>Tamamlanmamış mum</span>}
      {values.map(([label, value]) => <span key={label}>{label}: {value ?? "—"}</span>)}
    </div>
  );
}
