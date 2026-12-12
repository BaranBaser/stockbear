import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Database,
  Download,
  Gauge,
  KeyRound,
  Laptop,
  Moon,
  Palette,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
  UserRound,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { LocalDataNotice } from "@/components/LocalDataNotice";
import { clearAppCache, clearAppData } from "@/lib/local-data";
import {
  exportLocalRecords,
  previewLocalImport,
  restoreLocalImport,
  usePreferences,
  type LocalImportPlan,
} from "@/lib/preferences";
import {
  reloadLocalData,
  useAlarmHistory,
  useAlarms,
  usePortfolio,
  useWatchlist,
} from "@/lib/storage";
import { useAuth } from "@/lib/useAuth";
import { AccountSettings, SecuritySettings } from "./AccountSettings";
import {
  buttonClass,
  secondaryClass,
  SettingSwitch,
  SettingsCard,
} from "./SettingsControls";

const sections = [
  {
    key: "account",
    label: "Hesap",
    description: "Profil, kayıt ve giriş",
    icon: UserRound,
  },
  {
    key: "security",
    label: "Güvenlik",
    description: "Şifre ve açık oturumlar",
    icon: KeyRound,
  },
  {
    key: "appearance",
    label: "Görünüm",
    description: "Tema ve erişilebilirlik",
    icon: Palette,
  },
  {
    key: "notifications",
    label: "Bildirimler",
    description: "İzinler ve fiyat alarmları",
    icon: Bell,
  },
  {
    key: "data",
    label: "Veri ve yedekler",
    description: "Yerel kayıtlar ve dışa aktarım",
    icon: Database,
  },
  {
    key: "advanced",
    label: "Gelişmiş",
    description: "Bağlantı ve uygulama kontrolü",
    icon: SlidersHorizontal,
  },
] as const;
export type SettingsSection = (typeof sections)[number]["key"];

function AppearanceSettings() {
  const preferences = usePreferences();
  const save = (value: Parameters<typeof preferences.update>[0]) => {
    if (preferences.update(value)) toast.success("Görünüm kaydedildi.");
  };
  return (
    <SettingsCard
      icon={Palette}
      title="Sana uygun bir çalışma alanı"
      description="Değişiklikler anında uygulanır ve bu tarayıcıda saklanır."
    >
      {preferences.issue && (
        <p role="alert" className="text-sm text-destructive">
          {preferences.issue.message}
          <button className="underline ml-2" onClick={preferences.reload}>
            Yeniden oku
          </button>
        </p>
      )}
      <fieldset>
        <legend className="text-sm font-semibold mb-3">Uygulama teması</legend>
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              { value: "dark", label: "Koyu", icon: Moon },
              { value: "light", label: "Açık", icon: Sun },
              { value: "system", label: "Sistem", icon: Laptop },
            ] as const
          ).map((item) => (
            <button
              type="button"
              key={item.value}
              aria-pressed={preferences.data.theme === item.value}
              onClick={() => save({ theme: item.value })}
              className={`rounded-xl border p-4 text-sm flex flex-col items-center gap-3 ${preferences.data.theme === item.value ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary/30"}`}
            >
              <item.icon className="w-6 h-6" />
              {item.label}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="pt-5 border-t border-border">
        <p className="text-sm font-semibold mb-3">Görünüm yoğunluğu</p>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              {
                value: "comfortable",
                label: "Rahat",
                detail: "Daha geniş boşluklar",
              },
              {
                value: "compact",
                label: "Kompakt",
                detail: "Ekranda daha fazla bilgi",
              },
            ] as const
          ).map((item) => (
            <button
              key={item.value}
              aria-pressed={preferences.data.density === item.value}
              onClick={() => save({ density: item.value })}
              className={`rounded-xl border p-4 text-left ${preferences.data.density === item.value ? "border-primary bg-primary/10" : "border-border"}`}
            >
              <span className="block text-sm font-medium">{item.label}</span>
              <span className="block text-xs text-muted-foreground mt-1">
                {item.detail}
              </span>
            </button>
          ))}
        </div>
      </div>
      <fieldset className="pt-5 border-t border-border">
        <legend className="text-sm font-semibold pt-4 mb-3">Yazı boyutu</legend>
        <div className="flex gap-2">
          {([100, 110, 120] as const).map((scale) => (
            <button
              type="button"
              key={scale}
              aria-pressed={preferences.data.fontScale === scale}
              className={`${secondaryClass} ${preferences.data.fontScale === scale ? "border-primary text-primary" : ""}`}
              onClick={() => save({ fontScale: scale })}
            >
              %{scale}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="border-t border-border">
        <SettingSwitch
          label="Hareketleri azalt"
          description="Geçiş ve animasyonları azaltarak daha sakin bir arayüz kullan."
          checked={preferences.data.reduceMotion}
          onChange={(value) => save({ reduceMotion: value })}
        />
      </div>
      <button
        className={secondaryClass}
        onClick={() => {
          if (preferences.reset())
            toast.success("Görünüm varsayılanlara döndü.");
        }}
      >
        Görünümü varsayılanlara döndür
      </button>
    </SettingsCard>
  );
}

function NotificationSettings() {
  const [permission, setPermission] = useState<string>("loading");
  const [error, setError] = useState("");
  useEffect(() => {
    const refresh = () =>
      setPermission(
        typeof Notification === "undefined"
          ? "unsupported"
          : Notification.permission,
      );
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  const request = async () => {
    setError("");
    try {
      setPermission(await Notification.requestPermission());
    } catch {
      setError("Bildirim izni istenemedi. Tarayıcı ayarlarını kontrol et.");
    }
  };
  return (
    <SettingsCard
      icon={Bell}
      title="Bildirim tercihlerin"
      description="Fiyat alarmları ve tarayıcının bildirim iznini birlikte yönet."
    >
      <div className="rounded-xl border border-border p-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Tarayıcı bildirimleri</p>
          <p className="text-xs text-muted-foreground mt-1">
            {permission === "granted"
              ? "Bu siteye bildirim izni verilmiş."
              : permission === "denied"
                ? "İzin engellenmiş. İzni tarayıcının site ayarlarından değiştirebilirsin."
                : permission === "unsupported"
                  ? "Bu tarayıcı bildirimleri desteklemiyor."
                  : permission === "loading"
                    ? "İzin durumu kontrol ediliyor…"
                    : "Bildirim göstermek için iznin gerekiyor."}
          </p>
        </div>
        <span className="text-xs rounded-full bg-secondary px-3 py-1.5 shrink-0">
          {permission === "granted"
            ? "İzinli"
            : permission === "denied"
              ? "Engelli"
              : permission === "unsupported"
                ? "Desteklenmiyor"
                : "Bekliyor"}
        </span>
      </div>
      {permission === "default" && (
        <button className={buttonClass} onClick={() => void request()}>
          Bildirimlere izin ver
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="rounded-xl bg-secondary/40 p-4 space-y-2">
        <h3 className="text-sm font-semibold">
          Fiyat alarmları nasıl çalışır?
        </h3>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Alarmlar yalnızca Alarmlar sayfası açıkken kontrol edilir. Tarayıcı
          kapalıyken bildirim gönderilmez. İzin vermesen de tetiklenen
          alarmların geçmişini uygulamada görebilirsin.
        </p>
        <Link
          to="/alarm"
          className="inline-flex text-sm text-primary underline pt-2"
        >
          Alarmları yönet
        </Link>
      </div>
      <p className="text-xs text-muted-foreground">
        Haber bildirimleri, günlük e-posta özeti ve arka plan push bu sürümde
        sunulmuyor. Hesap doğrulama ve şifre sıfırlama postaları bu tercihlerden
        bağımsızdır.
      </p>
    </SettingsCard>
  );
}

function DataSettings() {
  const preferences = usePreferences();
  const watch = useWatchlist();
  const portfolio = usePortfolio();
  const alarms = useAlarms();
  const history = useAlarmHistory();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [importPlan, setImportPlan] = useState<LocalImportPlan>();
  const [importName, setImportName] = useState("");
  const [importError, setImportError] = useState("");
  const download = () => {
    try {
      const content = exportLocalRecords(localStorage);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(content, null, 2)], {
          type: "application/json",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `stockbear-yedek-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Yedek dosyası hazırlandı.");
    } catch {
      toast.error("Yedek oluşturulamadı. Tarayıcı depolamasını kontrol et.");
    }
  };
  const reset = () => {
    if (
      !window.confirm(
        "Bu tarayıcıdaki portföy, takip listesi, alarmlar ve alarm geçmişi silinecek. Takip listesi varsayılanlara dönecek. Hesabın ve görünüm tercihlerin korunacak. Önce yedek almanı öneririz. Devam edilsin mi?",
      )
    )
      return;
    setBusy(true);
    try {
      clearAppData(localStorage);
      queryClient.removeQueries({ type: "inactive" });
      toast.success("Yerel kayıtlar sıfırlandı.");
    } catch {
      toast.error(
        "Kayıtların tamamı sıfırlanamadı. Mevcut veriler yeniden okunuyor.",
      );
    } finally {
      reloadLocalData();
      setBusy(false);
    }
  };
  const selectBackup = async (file?: File) => {
    setImportPlan(undefined);
    setImportName("");
    setImportError("");
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setImportError("Yedek dosyası 5 MB sınırını aşıyor.");
      return;
    }
    try {
      const plan = previewLocalImport(await file.text(), localStorage);
      setImportPlan(plan);
      setImportName(file.name);
    } catch {
      setImportError("Yedek dosyası okunamadı.");
    }
  };
  const restore = () => {
    if (!importPlan || importPlan.invalid.length) return;
    const overwrite = importPlan.conflicts.length;
    if (!window.confirm(
      `${Object.keys(importPlan.records).length} yerel kayıt içe aktarılacak. ${overwrite} mevcut kayıt üzerine yazılacak; yedekte olmayan kayıtlar korunacak. Devam edilsin mi?`,
    )) return;
    setBusy(true);
    try {
      restoreLocalImport(importPlan, localStorage);
      reloadLocalData();
      preferences.reload();
      queryClient.clear();
      setImportPlan(undefined);
      setImportName("");
      toast.success("Yedek yerel kayıtlara geri yüklendi.");
    } catch {
      reloadLocalData();
      preferences.reload();
      toast.error("Yedek uygulanamadı. Mevcut kayıtları kontrol et.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <SettingsCard
        icon={Database}
        title="Kayıtlarının kontrolü sende"
        description="Portföyün, takip listen ve alarmların bu tarayıcıda tutulur. Hesaba giriş yapmak bu verileri buluta taşımaz."
      >
        <div className="grid grid-cols-2 gap-3">
          {[
            {
              label: "Takip edilen hisse",
              value: watch.list.length,
              status: watch.storage,
            },
            {
              label: "Portföy pozisyonu",
              value: portfolio.items.length,
              status: portfolio.storage,
            },
            {
              label: "Fiyat alarmı",
              value: alarms.alarms.length,
              status: alarms.storage,
            },
            {
              label: "Alarm geçmişi",
              value: history.entries.length,
              status: history.storage,
            },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-secondary/40 p-4">
              <p className="text-2xl font-bold">
                {!item.status.ready || item.status.issue ? "—" : item.value}
              </p>
              <p className="text-xs text-muted-foreground mt-1">{item.label}</p>
            </div>
          ))}
        </div>
        <LocalDataNotice status={watch.storage} label="Takip listesi" />
        <LocalDataNotice status={portfolio.storage} label="Portföy" />
        <LocalDataNotice status={alarms.storage} label="Alarmlar" />
        <LocalDataNotice status={history.storage} label="Alarm geçmişi" />
        <div className="rounded-xl border border-border p-4">
          <h3 className="font-semibold text-sm">Veri yedeği</h3>
          <p className="text-xs text-muted-foreground mt-2 mb-4 leading-relaxed">
            Kayıtlarını ve görünüm tercihlerini JSON olarak indir. Şifren ve
            oturum anahtarların yedeğe dahil edilmez. Otomatik geri yükleme
            henüz sunulmuyor.
          </p>
          <button className={buttonClass} onClick={download}>
            <Download className="w-4 h-4" />
            Yedeği indir
          </button>
          <label className={`${secondaryClass} mt-2 inline-flex cursor-pointer items-center gap-2`}>
            <Upload className="w-4 h-4" />
            Yedek dosyası seç
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="JSON yedek dosyası seç"
              disabled={busy}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                void selectBackup(file);
              }}
            />
          </label>
          {importName && importPlan && (
            <div className="mt-3 rounded-lg border border-border p-3 text-xs space-y-2" aria-live="polite">
              <p>{importName}: {Object.keys(importPlan.records).length} kayıt önizlendi; {importPlan.conflicts.length} mevcut kayıt çakışıyor.</p>
              {importPlan.conflicts.length > 0 && <p>Üzerine yazılacak kayıtlar: {importPlan.conflicts.join(", ")}</p>}
              {importPlan.invalid.map((message) => <p key={message} role="alert" className="text-destructive">{message}</p>)}
              {!importPlan.invalid.length && <button className={buttonClass} disabled={busy} onClick={restore}>Önizlemeyi geri yükle</button>}
            </div>
          )}
          {importError && <p role="alert" className="mt-2 text-xs text-destructive">{importError}</p>}
        </div>
      </SettingsCard>
      <section className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5">
        <h2 className="font-semibold text-sm">Yerel kayıtları sıfırla</h2>
        <p className="text-xs text-muted-foreground my-3 leading-relaxed">
          Bu işlem yalnızca bu tarayıcıdaki portföy, takip ve alarm kayıtlarını
          sıfırlar. Hesabını silmez ve oturumunu kapatmaz.
        </p>
        <button
          className={`${secondaryClass} border-destructive/30 text-destructive`}
          disabled={busy}
          onClick={reset}
        >
          <Trash2 className="w-4 h-4" />
          Kayıtları sıfırla
        </button>
      </section>
    </>
  );
}

function AdvancedSettings() {
  const [online, setOnline] = useState(true);
  const [health, setHealth] = useState<"idle" | "loading" | "ok" | "error">(
    "idle",
  );
  const [cacheSize, setCacheSize] = useState<string>("—");
  const queryClient = useQueryClient();
  const preferences = usePreferences();
  const measure = () => {
    try {
      let bytes = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith("stockbear.cache."))
          bytes += (localStorage.getItem(key)?.length ?? 0) * 2;
      }
      setCacheSize(`${(bytes / 1024).toFixed(1)} KB`);
    } catch {
      setCacheSize("Erişilemiyor");
    }
  };
  useEffect(() => {
    measure();
    const refresh = () => setOnline(navigator.onLine);
    refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    return () => {
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
    };
  }, []);
  const check = async () => {
    setHealth("loading");
    try {
      const response = await fetch("/health", {
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok || (await response.json()).status !== "ok")
        throw new Error("unavailable");
      setHealth("ok");
    } catch {
      setHealth("error");
    }
  };
  return (
    <SettingsCard
      icon={SlidersHorizontal}
      title="Gelişmiş kontroller"
      description="Bağlantıyı kontrol et ve kişisel kayıtlarına dokunmadan önbelleği temizle."
    >
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="rounded-xl bg-secondary/40 p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            {online ? (
              <Wifi className="w-4 h-4 text-primary" />
            ) : (
              <WifiOff className="w-4 h-4 text-destructive" />
            )}{" "}
            {online ? "İnternet bağlantısı açık" : "Çevrimdışısın"}
          </p>
          <p className="text-xs text-muted-foreground mt-2">
            Fiyatlar ve hesap işlemleri internet gerektirir.
          </p>
        </div>
        <div className="rounded-xl bg-secondary/40 p-4">
          <p className="text-sm font-medium">Yerel önbellek</p>
          <p className="text-lg font-semibold mt-1">{cacheSize}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          className={secondaryClass}
          disabled={health === "loading"}
          onClick={() => void check()}
        >
          <Gauge className="w-4 h-4" />
          {health === "loading"
            ? "Kontrol ediliyor…"
            : "Sunucu bağlantısını kontrol et"}
        </button>
        <button
          className={secondaryClass}
          onClick={() => {
            try {
              clearAppCache(localStorage);
              queryClient.removeQueries({ type: "inactive" });
              measure();
              toast.success(
                "Önbellek temizlendi. Kişisel kayıtların ve hesabın korundu.",
              );
            } catch {
              toast.error("Önbellek temizlenemedi.");
            }
          }}
        >
          <RefreshCw className="w-4 h-4" />
          Önbelleği temizle
        </button>
      </div>
      {health !== "idle" && (
        <p
          role={health === "error" ? "alert" : "status"}
          className={`text-sm ${health === "error" ? "text-destructive" : "text-muted-foreground"}`}
        >
          {health === "ok"
            ? "Stockbear sunucusuna ulaşılıyor. Piyasa veri hizmetlerinin durumu ilgili ekranlarda ayrıca gösterilir."
            : health === "error"
              ? "Sunucuya ulaşılamadı. Bağlantını kontrol edip tekrar dene."
              : "Bağlantı kontrolü sürüyor…"}
        </p>
      )}
      <div className="border-t border-border pt-4">
        <p className="text-sm font-medium">Saklama durumu</p>
        <p className="text-xs text-muted-foreground mt-2">
          {preferences.issue
            ? "Tarayıcı kayıtlarında bir sorun var. Görünüm bölümündeki uyarıyı incele."
            : preferences.ready
              ? "Görünüm tercihlerin bu tarayıcıda okunabiliyor."
              : "Kontrol ediliyor…"}
        </p>
      </div>
      <p className="text-xs text-muted-foreground">
        Çevrimdışı uygulama kurulumu bu sürümde sunulmuyor. Bu kontroller
        kişisel verilerini silmez veya başka bir cihaza göndermez.
      </p>
    </SettingsCard>
  );
}

export function SettingsPage({
  section = "account",
  authMode = "signin",
}: {
  section?: SettingsSection;
  authMode?: "signin" | "signup";
}) {
  const auth = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (auth.recovery && section !== "security")
      void navigate({
        to: "/ayarlar",
        search: { section: "security", flow: "recovery" },
        replace: true,
      });
  }, [auth.recovery, section, navigate]);
  const select = (key: SettingsSection) =>
    void navigate({ to: "/ayarlar", search: { section: key } });
  const selected = sections.find((item) => item.key === section)!;
  return (
    <AppShell>
      <header className="rounded-2xl border border-border bg-card p-5 md:p-7 relative overflow-hidden">
        <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full bg-primary/5 pointer-events-none" />
        <div className="relative">
          <p className="text-[10px] tracking-[0.2em] font-bold text-primary mb-3">
            KİŞİSEL ÇALIŞMA ALANIN
          </p>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
                Ayarlar
              </h1>
              <p className="text-sm text-muted-foreground mt-2">
                Hesabını güvenceye al. Stockbear’ı kendine göre düzenle.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-secondary/60 px-3 py-2 text-xs border border-border">
              <ShieldCheck className="w-4 h-4 text-primary" />
              {auth.loading
                ? "Hesap kontrol ediliyor"
                : auth.user
                  ? "Hesabına giriş yapıldı"
                  : "Misafir kullanım"}
            </span>
          </div>
        </div>
      </header>
      <div className="grid lg:grid-cols-[240px_minmax(0,1fr)] gap-6 items-start">
        <nav
          aria-label="Ayarlar bölümleri"
          className="lg:sticky lg:top-24 min-w-0"
        >
          <div
            role="tablist"
            aria-label="Ayarlar"
            className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:rounded-2xl lg:border lg:border-border lg:bg-card lg:p-2"
          >
            {sections.map((item, index) => (
              <button
                key={item.key}
                role="tab"
                id={`settings-tab-${item.key}`}
                aria-controls={`settings-panel-${item.key}`}
                aria-selected={section === item.key}
                tabIndex={section === item.key ? 0 : -1}
                onClick={() => select(item.key)}
                onKeyDown={(event) => {
                  const delta = ["ArrowRight", "ArrowDown"].includes(event.key)
                    ? 1
                    : ["ArrowLeft", "ArrowUp"].includes(event.key)
                      ? -1
                      : 0;
                  if (!delta && event.key !== "Home" && event.key !== "End")
                    return;
                  event.preventDefault();
                  const next =
                    event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? sections.length - 1
                        : (index + delta + sections.length) % sections.length;
                  select(sections[next].key);
                  document
                    .getElementById(`settings-tab-${sections[next].key}`)
                    ?.focus();
                }}
                className={`shrink-0 text-left rounded-xl px-4 py-3 flex items-center gap-3 transition-colors ${section === item.key ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary/50"}`}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span>
                  <span className="block text-sm font-semibold whitespace-nowrap">
                    {item.label}
                  </span>
                  <span className="hidden lg:block text-[10px] text-muted-foreground mt-1">
                    {item.description}
                  </span>
                </span>
              </button>
            ))}
          </div>
          <p className="hidden lg:block text-[11px] text-muted-foreground leading-relaxed p-4">
            Tercihlerin bu tarayıcıya özeldir. Hassas hesap işlemlerini Güvenlik
            bölümünden yönetebilirsin.
          </p>
        </nav>
        <div
          role="tabpanel"
          id={`settings-panel-${section}`}
          aria-labelledby={`settings-tab-${section}`}
          className="min-w-0 space-y-5 max-w-3xl"
          tabIndex={0}
        >
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <selected.icon className="w-3.5 h-3.5" />
            {selected.label}
          </div>
          {section === "account" && (
            <AccountSettings
              key={authMode}
              auth={auth}
              initialMode={authMode}
            />
          )}
          {section === "security" && <SecuritySettings auth={auth} />}
          {section === "appearance" && <AppearanceSettings />}
          {section === "notifications" && <NotificationSettings />}
          {section === "data" && <DataSettings />}
          {section === "advanced" && <AdvancedSettings />}
        </div>
      </div>
    </AppShell>
  );
}
