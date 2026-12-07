import { Link } from "@tanstack/react-router";
import { LogOut, UserRound } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/lib/useAuth";
import { authErrorMessage, getAuthClient } from "@/lib/auth-client";

export function HeaderAccount() {
  const auth = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");
  const signOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setError("");
    try {
      const client = getAuthClient();
      if (!client) throw new Error("Auth unavailable");
      const result = await client.auth.signOut({ scope: "local" });
      if (result.error) throw result.error;
    } catch (failure) {
      setError(authErrorMessage(failure));
    } finally {
      setSigningOut(false);
    }
  };
  if (auth.loading)
    return (
      <span
        className="h-9 w-32 animate-pulse rounded-lg bg-secondary"
        aria-label="Hesap yükleniyor"
      />
    );
  if (auth.error)
    return (
      <details className="relative">
        <summary className="cursor-pointer rounded-lg border border-border px-3 py-2 text-xs">
          {auth.guestFallback ? "Misafir modu" : "Oturum doğrulanamadı"}
        </summary>
        <div className="absolute right-0 top-full z-50 mt-2 w-60 space-y-2 rounded-xl border border-border bg-popover p-3 text-xs shadow-xl">
          <p role="status">Hesap kayıtların korunuyor. {auth.guestFallback ? "Değişiklikler yalnız misafir kayıtlarına yazılır." : "Bağlantıyı yeniden dene veya ayrı misafir kayıtlarını aç."}</p>
          <button className="block underline" type="button" onClick={auth.retrySession}>Oturumu yeniden dene</button>
          {!auth.guestFallback && <button className="block underline" type="button" onClick={auth.continueAsGuest}>Misafir olarak devam et</button>}
        </div>
      </details>
    );
  if (auth.user)
    return (
      <details className="relative">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-secondary">
          <UserRound className="h-4 w-4" /> Hesabım
        </summary>
        <nav
          aria-label="Hesap menüsü"
          className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-border bg-popover p-2 shadow-xl"
        >
          <p className="truncate px-3 py-2 text-xs text-muted-foreground">
            {auth.user.email}
          </p>
          <Link
            to="/ayarlar"
            search={{ section: "account" }}
            className="block rounded-lg px-3 py-2 text-sm hover:bg-secondary"
          >
            Hesap ayarları
          </Link>
          <Link
            to="/ayarlar"
            search={{ section: "security" }}
            className="block rounded-lg px-3 py-2 text-sm hover:bg-secondary"
          >
            Güvenlik ve şifre
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            disabled={signingOut}
            className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-border px-3 py-2 text-left text-sm text-destructive hover:bg-secondary disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
            {signingOut ? "Çıkış yapılıyor…" : "Çıkış yap"}
          </button>
          {error && (
            <p role="alert" className="px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}
        </nav>
      </details>
    );
  return (
    <nav
      aria-label="Hesap işlemleri"
      className="flex shrink-0 items-center gap-1.5 text-xs"
    >
      <Link
        to="/ayarlar"
        search={{ section: "account", mode: "signin" }}
        className="header-signin"
      >
        Giriş yap
      </Link>
      <Link
        to="/ayarlar"
        search={{ section: "account", mode: "signup" }}
        className="gold-button header-signup"
      >
        Kayıt ol
      </Link>
    </nav>
  );
}
