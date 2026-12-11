import { useState } from "react";
import type { LocalDataStatus } from "@/lib/storage";

export function LocalDataNotice({
  status,
  label = "Yerel kayıt",
  showLocation = false,
}: {
  status: LocalDataStatus;
  label?: string;
  showLocation?: boolean;
}) {
  const [backupError, setBackupError] = useState(false);
  if (!status.ready)
    return (
      <p role="status" className="text-xs text-muted-foreground my-3">
        Yerel kayıtlar yükleniyor…
      </p>
    );
  if (!status.issue) return showLocation ? <LocalStorageLocation /> : null;
  const downloadBackup = () => {
    const raw = status.readBackup();
    if (raw === null) {
      setBackupError(true);
      return;
    }
    const file = new Blob([JSON.stringify({ key: status.key, raw }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${status.key}-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupError(false);
  };
  return (
    <div
      role="alert"
      className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 my-3 text-sm"
    >
      <p className="font-semibold mb-1">{label}</p>
      <p>{status.issue.message}</p>
      <div className="flex flex-wrap gap-4 mt-2 text-xs">
        <button type="button" className="underline" onClick={status.reload}>
          Yeniden oku
        </button>
        <button type="button" className="underline" onClick={downloadBackup}>
          Mevcut kaydın yedeğini indir
        </button>
      </div>
      {backupError && (
        <p className="text-xs mt-2">
          Yedek okunamadı veya henüz kaydedilmiş veri yok.
        </p>
      )}
    </div>
  );
}

export function LocalStorageLocation() {
  return (
    <p className="text-xs text-muted-foreground">
      Bu tarayıcıda saklanıyor · Cihazlar arasında eşitlenmez.
    </p>
  );
}
