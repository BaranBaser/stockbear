import { catalogueSnapshotMaxAgeDays, catalogueSnapshotStatus } from "@/lib/asset-catalog";

export function CatalogSnapshotDate({ date, label = "Katalog kaynak tarihi" }: { date: string | null; label?: string }) {
  const status = catalogueSnapshotStatus(date);
  return <span className="text-xs text-muted-foreground">
    {label} · {status === "unknown" || !date ? "Bilinmiyor" : <time dateTime={date}>{date}</time>}
    {status === "stale" && ` · Katalog görüntüsü ${catalogueSnapshotMaxAgeDays} günden eski`}
  </span>;
}
