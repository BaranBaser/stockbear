import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export const emailSchema = z.string().trim().email().max(254);
export const passwordSchema = z
  .string()
  .min(10, "Şifren en az 10 karakter olmalı.")
  .max(128);
export const displayNameSchema = z.string().trim().min(2).max(80);
let client: SupabaseClient | undefined;
export const isEmailDeliveryReady =
  import.meta.env.VITE_AUTH_EMAIL_READY === "true";
export const isAuthConfigured = Boolean(
  import.meta.env.VITE_SUPABASE_URL &&
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);

export function getAuthClient() {
  if (typeof window === "undefined" || !isAuthConfigured) return null;
  client ??= createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        flowType: "pkce",
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
        storageKey: "stockbear.auth",
      },
    },
  );
  return client;
}

export function authRedirect(recovery = false) {
  return new URL(
    `/ayarlar?section=${recovery ? "security&flow=recovery" : "account"}`,
    window.location.origin,
  ).href;
}

export function authErrorMessage(error: unknown): string {
  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "";
  const messages: Record<string, string> = {
    invalid_credentials:
      "E-posta veya şifre hatalı. Bilgilerini kontrol edip tekrar dene.",
    email_not_confirmed: "Giriş yapmadan önce e-posta adresini doğrula.",
    over_email_send_rate_limit:
      "Çok fazla e-posta istendi. Bir süre bekleyip tekrar dene.",
    over_request_rate_limit:
      "Çok fazla deneme yapıldı. Bir süre sonra tekrar dene.",
    email_address_not_authorized:
      "Doğrulama e-postaları henüz genel kullanıma açılmadı. Daha sonra tekrar dene.",
    unexpected_failure:
      "Hesap hizmetinde bir sorun oluştu. İşlemin tamamlanmadı; bir süre sonra tekrar dene.",
    weak_password: "Daha güçlü bir şifre seç. En az 10 karakter kullan.",
    same_password: "Yeni şifren mevcut şifrenden farklı olmalı.",
    otp_expired: "Bağlantının süresi dolmuş. Yeni bir bağlantı iste.",
    session_not_found: "Oturumun sona erdi. Yeniden giriş yap.",
    user_already_exists:
      "Bu adresle giriş yapmayı veya şifreni sıfırlamayı dene.",
  };
  if (error instanceof z.ZodError)
    return "Adını, e-posta adresini ve şifreni kontrol et. Şifre en az 10 karakter olmalı.";
  return (
    messages[code] ??
    "İşlem tamamlanamadı. Bağlantını kontrol edip tekrar dene."
  );
}
