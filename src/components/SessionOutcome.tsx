import { formatPercentChangeFixed } from "@/lib/decimal";

export function SessionOutcome({
  decision, direction, originClose, targetClose,
}: {
  decision: string;
  direction?: number;
  originClose?: string;
  targetClose?: string;
}) {
  if (direction === undefined || !originClose || !targetClose) {
    return <span>Gerçekleşen sonuç yok</span>;
  }
  const expected = decision === "AL" ? 1 : decision === "SAT" ? -1 : undefined;
  const movement = direction > 0 ? "Yükseldi" : direction < 0 ? "Düştü" : "Değişmedi";
  const agreement = expected === undefined ? "Yön sinyali yok"
    : direction === 0 ? "Yön oluşmadı"
      : direction === expected ? "Sinyalle aynı yön" : "Sinyalin tersi yön";
  const change = formatPercentChangeFixed(originClose, targetClose, 8);
  return (
    <span>
      {movement}{change !== null && " · %" + change.replace(".", ",")}
      <span className="block text-muted-foreground">{agreement}</span>
    </span>
  );
}
