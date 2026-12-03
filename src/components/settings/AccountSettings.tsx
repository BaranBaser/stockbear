import { useEffect, useState, type FormEvent } from "react";
import {
  UserRound,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  LogOut,
  KeyRound,
  CheckCircle2,
} from "lucide-react";
import {
  authErrorMessage,
  authRedirect,
  displayNameSchema,
  emailSchema,
  getAuthClient,
  isAuthConfigured,
  isEmailDeliveryReady,
  passwordSchema,
} from "@/lib/auth-client";
import type { useAuth } from "@/lib/useAuth";
import { StockbearBrand } from "@/components/StockbearBrand";
import {
  SettingsCard,
  buttonClass,
  fieldClass,
  secondaryClass,
} from "./SettingsControls";

type AuthState = ReturnType<typeof useAuth>;
type Mode = "signin" | "signup" | "reset";
const unwrap = <T extends { data: unknown; error: unknown }>(
  result: T,
): T["data"] => {
  if (result.error) throw result.error;
  return result.data;
};

function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  minLength,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-2">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          className={`${fieldClass} pr-12`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required
          minLength={minLength}
          maxLength={128}
          autoComplete={autoComplete}
        />
        <button
          type="button"
          className="absolute right-3 top-3 text-muted-foreground p-0.5"
          onClick={() => setVisible(!visible)}
          aria-label={`${label}: ${visible ? "gizle" : "göster"}`}
        >
          {visible ? (
            <EyeOff className="h-5 w-5" />
          ) : (
            <Eye className="h-5 w-5" />
          )}
        </button>
      </div>
    </div>
  );
}

export function AccountSettings({
  auth,
  initialMode = "signin",
}: {
  auth: AuthState;
  initialMode?: "signin" | "signup";
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const profileName = String(auth.user?.user_metadata.display_name ?? "");
  useEffect(() => {
    setName(profileName);
  }, [auth.user?.id, profileName]);
  const changeMode = (next: Mode) => {
    setMode(next);
    setError("");
    setMessage("");
    setPassword("");
    setConfirm("");
  };
  const run = async (operation: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
    } catch (failure) {
      setError(authErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const client = getAuthClient();
      if (!client) throw new Error("unavailable");
      const address = emailSchema.parse(email);
      if (mode === "reset") {
        if (!isEmailDeliveryReady) {
          setError("E-posta gönderim hizmetinin kurulumu henüz tamamlanmadı.");
          return;
        }
        unwrap(
          await client.auth.resetPasswordForEmail(address, {
            redirectTo: authRedirect(true),
          }),
        );
        setMessage(
          "Bu adres için işlem uygunsa şifre sıfırlama bağlantısı gönderildi. Gelen kutunu ve spam klasörünü kontrol et.",
        );
        return;
      }
      if (mode === "signup") {
        if (!isEmailDeliveryReady) {
          setError("E-posta gönderim hizmetinin kurulumu henüz tamamlanmadı.");
          return;
        }
        if (password !== confirm) {
          setError("Şifreler eşleşmiyor.");
          return;
        }
        const displayName = displayNameSchema.parse(name);
        const result = unwrap(
          await client.auth.signUp({
            email: address,
            password: passwordSchema.parse(password),
            options: {
              data: { display_name: displayName },
              emailRedirectTo: authRedirect(),
            },
          }),
        );
        setMessage(
          result.session
            ? "Hesabın oluşturuldu."
            : "Bu adresle kayıt işlemi uygunsa doğrulama bağlantısı gönderildi. Gelen kutunu ve spam klasörünü kontrol et.",
        );
        setPassword("");
        setConfirm("");
      } else {
        unwrap(
          await client.auth.signInWithPassword({ email: address, password }),
        );
        setPassword("");
        setMessage("Giriş yapıldı.");
      }
    });
  };
  const resend = () =>
    void run(async () => {
      if (!isEmailDeliveryReady) {
        setError("E-posta gönderim hizmetinin kurulumu henüz tamamlanmadı.");
        return;
      }
      const client = getAuthClient();
      if (!client) return;
      const address = emailSchema.parse(auth.user?.email ?? email);
      unwrap(
        await client.auth.resend({
          type: "signup",
          email: address,
          options: { emailRedirectTo: authRedirect() },
        }),
      );
      setMessage(
        "Bu adres için işlem uygunsa yeni doğrulama bağlantısı gönderildi.",
      );
    });
  if (auth.loading)
    return (
      <p role="status" className="p-8 text-sm text-muted-foreground">
        Hesap durumu kontrol ediliyor…
      </p>
    );
  return (
    <SettingsCard
      icon={UserRound}
      title={auth.user ? "Hesap bilgilerin" : "Stockbear hesabın"}
      description={
        auth.user
          ? "Profilini ve hesabına erişimini yönet."
          : "E-posta adresinle güvenli bir hesap oluştur veya mevcut hesabına giriş yap."
      }
    >
      {!auth.user && <StockbearBrand />}
      {(error || auth.error) && (
        <p
          role="alert"
          className="rounded-xl bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive"
        >
          {error || auth.error}
        </p>
      )}
      {message && (
        <p
          role="status"
          className="rounded-xl bg-primary/10 border border-primary/20 p-3 text-sm leading-relaxed"
        >
          {message}
        </p>
      )}
      {!isAuthConfigured && (
        <p role="status" className="rounded-xl bg-secondary p-4 text-sm">
          Hesap hizmeti hazırlanıyor. Bu sırada uygulamayı hesap açmadan
          kullanabilirsin.
        </p>
      )}
      {isAuthConfigured && !isEmailDeliveryReady && !auth.user && (
        <p
          role="status"
          className="rounded-xl bg-secondary p-4 text-sm leading-relaxed"
        >
          E-posta gönderim hizmetinin kurulumu sürüyor. Yeni hesap kayıtları ve
          şifre sıfırlama, mail gönderimi doğrulandıktan sonra açılacak. Mevcut
          hesabınla giriş yapabilirsin.
        </p>
      )}
      {auth.user ? (
        <>
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-primary/15 text-primary flex items-center justify-center text-xl font-bold">
              {String(
                auth.user.user_metadata.display_name || auth.user.email || "S",
              )
                .slice(0, 1)
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-semibold break-words">
                {auth.user.user_metadata.display_name || "Stockbear üyesi"}
              </p>
              <p className="text-sm text-muted-foreground break-all">
                {auth.user.email}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-secondary px-3 py-1.5 text-xs inline-flex items-center gap-2">
              <ShieldCheck className="h-3.5 w-3.5" />
              {auth.user.email_confirmed_at
                ? "E-posta doğrulandı"
                : "E-posta doğrulaması bekleniyor"}
            </span>
            <span className="rounded-full bg-secondary px-3 py-1.5 text-xs">
              Katılım:{" "}
              {new Date(auth.user.created_at).toLocaleDateString("tr-TR")}
            </span>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void run(async () => {
                const client = getAuthClient();
                if (!client) return;
                unwrap(
                  await client.auth.updateUser({
                    data: { display_name: displayNameSchema.parse(name) },
                  }),
                );
                setMessage("Profilin güncellendi.");
              });
            }}
            className="space-y-3"
          >
            <label htmlFor="profile-name" className="block text-sm font-medium">
              Görünen ad
            </label>
            <input
              id="profile-name"
              className={fieldClass}
              value={name}
              onChange={(event) => setName(event.target.value)}
              minLength={2}
              maxLength={80}
              autoComplete="name"
              required
            />
            <button className={buttonClass} disabled={busy}>
              Profili kaydet
            </button>
          </form>
          {!auth.user.email_confirmed_at && (
            <button
              type="button"
              className={secondaryClass}
              onClick={resend}
              disabled={!isEmailDeliveryReady || busy}
            >
              <Mail className="h-4 w-4" />
              Doğrulama bağlantısını tekrar gönder
            </button>
          )}
          <div className="pt-4 border-t border-border flex flex-wrap gap-3">
            <button
              type="button"
              className={secondaryClass}
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const client = getAuthClient();
                  if (!client) return;
                  const result = await client.auth.signOut({ scope: "local" });
                  if (result.error) throw result.error;
                  setMessage(
                    "Bu cihazdan çıkış yapıldı. Yerel kayıtların korundu.",
                  );
                })
              }
            >
              <LogOut className="h-4 w-4" />
              Bu cihazdan çıkış yap
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="flex p-1 rounded-xl bg-secondary/50 gap-1">
            {(
              [
                { key: "signin", label: "Giriş yap" },
                { key: "signup", label: "Hesap oluştur" },
              ] as const
            ).map((item) => (
              <button
                type="button"
                key={item.key}
                aria-pressed={mode === item.key}
                onClick={() => changeMode(item.key)}
                disabled={busy}
                className={`flex-1 py-2.5 rounded-lg text-sm font-medium ${mode === item.key ? "bg-card shadow-sm" : "text-muted-foreground"}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          {mode === "reset" && (
            <div>
              <h3 className="font-semibold">Şifreni sıfırla</h3>
              <p className="text-sm text-muted-foreground mt-1">
                E-posta adresine güvenli bir sıfırlama bağlantısı gönderelim.
              </p>
            </div>
          )}
          <form onSubmit={submit} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label
                  htmlFor="account-name"
                  className="block text-sm font-medium mb-2"
                >
                  Görünen ad
                </label>
                <input
                  id="account-name"
                  className={fieldClass}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  required
                />
              </div>
            )}
            <div>
              <label
                htmlFor="account-email"
                className="block text-sm font-medium mb-2"
              >
                E-posta adresi
              </label>
              <input
                id="account-email"
                className={fieldClass}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={254}
                autoComplete="email"
                required
                placeholder="ornek@eposta.com"
              />
            </div>
            {mode !== "reset" && (
              <PasswordField
                id="account-password"
                label="Şifre"
                value={password}
                onChange={setPassword}
                minLength={mode === "signup" ? 10 : undefined}
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
              />
            )}
            {mode === "signup" && (
              <>
                <PasswordField
                  id="account-password-confirm"
                  label="Şifre tekrar"
                  value={confirm}
                  onChange={setConfirm}
                  minLength={10}
                  autoComplete="new-password"
                />
                <p className="text-xs text-muted-foreground">
                  En az 10 karakter kullan. Başka hesaplarında kullanmadığın bir
                  şifre seç.
                </p>
              </>
            )}
            <button
              type="submit"
              className={`${buttonClass} w-full`}
              disabled={
                busy ||
                !isAuthConfigured ||
                (mode !== "signin" && !isEmailDeliveryReady)
              }
            >
              {busy
                ? "İşlem yapılıyor…"
                : mode === "signup"
                  ? "Hesap oluştur"
                  : mode === "reset"
                    ? "Sıfırlama bağlantısı gönder"
                    : "Giriş yap"}
            </button>
          </form>
          <div className="flex flex-wrap justify-between gap-3 text-sm">
            <button
              type="button"
              disabled={busy}
              className="text-muted-foreground hover:text-primary"
              onClick={() => changeMode(mode === "reset" ? "signin" : "reset")}
            >
              {mode === "reset" ? "Girişe dön" : "Şifremi unuttum"}
            </button>
            {mode !== "reset" && (
              <button
                type="button"
                disabled={busy || !isAuthConfigured || !isEmailDeliveryReady}
                className="text-muted-foreground hover:text-primary"
                onClick={resend}
              >
                Doğrulama e-postasını tekrar gönder
              </button>
            )}
          </div>
        </>
      )}
      <p className="text-xs text-muted-foreground rounded-xl bg-secondary/40 p-3 leading-relaxed">
        Hesap açmak, portföyünü veya takip listeni otomatik olarak buluta
        taşımaz. Bu kayıtlar bu tarayıcıda kalır.
      </p>
    </SettingsCard>
  );
}

export function SecuritySettings({ auth }: { auth: AuthState }) {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (failure) {
      setError(authErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      if (password !== confirm) {
        setError("Şifreler eşleşmiyor.");
        return;
      }
      const nextPassword = passwordSchema.parse(password);
      const client = getAuthClient();
      if (!client || !auth.user) return;
      if (!auth.recovery)
        unwrap(
          await client.auth.signInWithPassword({
            email: emailSchema.parse(auth.user.email),
            password: current,
          }),
        );
      unwrap(await client.auth.updateUser({ password: nextPassword }));
      auth.finishRecovery();
      setCurrent("");
      setPassword("");
      setConfirm("");
      setMessage(
        "Şifren güncellendi. Bundan sonraki girişlerinde yeni şifreni kullan.",
      );
    });
  };
  return (
    <SettingsCard
      icon={KeyRound}
      title={auth.recovery ? "Yeni şifreni belirle" : "Güvenlik ve oturumlar"}
      description="Hesabına erişimi kontrol et, şifreni güncelle."
    >
      {(error || auth.error) && (
        <p
          role="alert"
          className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error || auth.error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded-xl bg-primary/10 p-3 text-sm">
          {message}
        </p>
      )}
      {auth.loading ? (
        <p role="status">Oturum kontrol ediliyor…</p>
      ) : !auth.user ? (
        <p className="text-sm text-muted-foreground">
          Şifreni değiştirmek için Hesap bölümünden giriş yap veya “Şifremi
          unuttum” bağlantısını kullan.
        </p>
      ) : (
        <>
          <div className="flex items-center gap-3 text-sm p-3 rounded-xl bg-secondary/40">
            <CheckCircle2 className="w-5 h-5 text-primary" />
            <div>
              <p>Bu cihazda oturum açık</p>
              <p className="text-xs text-muted-foreground mt-1 break-all">
                {auth.user.email}
              </p>
            </div>
          </div>
          <form onSubmit={submit} className="space-y-4">
            {!auth.recovery && (
              <PasswordField
                id="current-password"
                label="Mevcut şifre"
                value={current}
                onChange={setCurrent}
                autoComplete="current-password"
              />
            )}
            <PasswordField
              id="new-password"
              label="Yeni şifre"
              value={password}
              onChange={setPassword}
              minLength={10}
              autoComplete="new-password"
            />
            <PasswordField
              id="new-password-confirm"
              label="Yeni şifre tekrar"
              value={confirm}
              onChange={setConfirm}
              minLength={10}
              autoComplete="new-password"
            />
            <button className={buttonClass} disabled={busy}>
              {busy ? "Güncelleniyor…" : "Şifreyi güncelle"}
            </button>
          </form>
          {!auth.recovery && (
            <div className="pt-4 border-t border-border space-y-3">
              <h3 className="text-sm font-semibold">Diğer cihazlar</h3>
              <p className="text-xs text-muted-foreground">
                Diğer oturumların yenilenmesini durdurur. Bu cihazdaki oturumun
                açık kalır; mevcut erişimler süreleri dolana kadar devam
                edebilir.
              </p>
              <button
                className={secondaryClass}
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const client = getAuthClient();
                    if (!client) return;
                    const result = await client.auth.signOut({
                      scope: "others",
                    });
                    if (result.error) throw result.error;
                    setMessage("Diğer oturumların yenileme izni kaldırıldı.");
                  })
                }
              >
                Diğer oturumları kapat
              </button>
            </div>
          )}
        </>
      )}
    </SettingsCard>
  );
}
