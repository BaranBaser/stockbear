import type { ContentFeed } from "@/lib/content-feed";
export function ContentFeedStatus({
  feed,
  isError,
  isLoading,
}: {
  feed?: ContentFeed<unknown>;
  isError?: boolean;
  isLoading?: boolean;
}) {
  const failed = isError || feed?.status === "error";
  return (
    <p
      role={failed ? "alert" : "status"}
      className={`text-xs my-3 ${failed ? "text-destructive" : "text-muted-foreground"}`}
    >
      {isLoading
        ? "İçerik yükleniyor…"
        : failed
          ? "İçerik yenilenemedi. Önceki kayıtlar varsa güncel olmayabilir."
          : feed?.status === "partial"
            ? "Bazı kaynaklar alınamadı; yalnızca gelen içerik gösteriliyor."
            : feed?.status === "empty"
              ? "Sağlayıcı bu sorgu için içerik döndürmedi."
              : ""}
      {feed && (
        <>
          {" "}
          Kaynak: {feed.source}. Son sorgu:{" "}
          {new Date(feed.fetchedAt).toLocaleString("tr-TR", {
            timeZone: "Europe/Istanbul",
          })}
          . Saatler Türkiye saatidir.
        </>
      )}
    </p>
  );
}
