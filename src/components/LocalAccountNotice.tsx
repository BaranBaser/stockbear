import { useEffect, useState } from "react";
import { useAuth } from "@/lib/useAuth";
export function LocalAccountNotice() {
  const auth = useAuth();
  const [changed, setChanged] = useState(false);
  useEffect(() => {
    if (auth.loading) return;
    try {
      const key = "stockbear.lastAccount";
      const current = auth.user?.id ?? "guest";
      const previous = sessionStorage.getItem(key);
      if (previous !== null && previous !== current) setChanged(true);
      sessionStorage.setItem(key, current);
    } catch {
      /* The permanent note remains visible if session storage is blocked. */
    }
  }, [auth.loading, auth.user?.id]);
  return (
    <p
      role={changed ? "alert" : "note"}
      className="text-xs text-muted-foreground rounded-lg border border-border p-3"
    >
      {changed && <strong className="text-foreground">Hesap değişti. </strong>}
      Portföy, takip ve alarmlar bu tarayıcının ortak yerel verileridir. Hesap
      değiştirince ayrılmaz; bu tarayıcıyı kullanan diğer hesaplar da görebilir.
      Hesap girişi bulut yedeği veya veri izolasyonu sağlamaz.
    </p>
  );
}
