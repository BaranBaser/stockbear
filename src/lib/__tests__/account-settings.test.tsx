// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { User } from "@supabase/supabase-js";
import {
  AccountSettings,
  SecuritySettings,
} from "../../components/settings/AccountSettings";

const { auth } = vi.hoisted(() => ({
  auth: {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    updateUser: vi.fn(),
    signOut: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    resend: vi.fn(),
  },
}));
vi.mock("../../lib/auth-client", async (original) => ({
  ...(await original<typeof import("../../lib/auth-client")>()),
  isAuthConfigured: true,
  isEmailDeliveryReady: true,
  getAuthClient: () => ({ auth }),
}));
const user = {
  id: "test-account",
  app_metadata: {},
  aud: "authenticated",
  email: "test@example.com",
  user_metadata: { display_name: "Deneme" },
  created_at: "2026-11-13T00:00:00Z",
  email_confirmed_at: "2026-11-13T00:00:00Z",
} as User;
const state = {
  user: null,
  loading: false,
  recovery: false,
  error: null,
  guestFallback: false,
  continueAsGuest: vi.fn(),
  retrySession: vi.fn(),
  finishRecovery: vi.fn(),
};
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);
describe("account and security forms", () => {
  it("opens registration directly for the signup entry point", () => {
    render(<AccountSettings auth={state} initialMode="signup" />);
    expect(screen.getByLabelText("Görünen ad")).toBeTruthy();
    expect(screen.getByLabelText("Şifre tekrar", { exact: true })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Hesap oluştur", pressed: true }),
    ).toBeTruthy();
  });
  it("retains form input and does not claim success when registration fails", async () => {
    auth.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: { code: "email_address_not_authorized" },
    });
    render(<AccountSettings auth={state} />);
    fireEvent.click(screen.getByRole("button", { name: "Hesap oluştur" }));
    fireEvent.change(screen.getByLabelText("Görünen ad"), {
      target: { value: "Deneme" },
    });
    fireEvent.change(screen.getByLabelText("E-posta adresi"), {
      target: { value: "test@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Şifre", { exact: true }), {
      target: { value: "example-password-123" },
    });
    fireEvent.change(screen.getByLabelText("Şifre tekrar", { exact: true }), {
      target: { value: "example-password-123" },
    });
    fireEvent.submit(screen.getByLabelText("E-posta adresi").closest("form")!);
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "henüz genel kullanıma açılmadı",
      ),
    );
    expect(screen.queryByRole("status")).toBeNull();
    expect(
      (screen.getByLabelText("Şifre", { exact: true }) as HTMLInputElement)
        .value,
    ).toBe("example-password-123");
    expect(auth.signUp.mock.calls[0][0].options.emailRedirectTo).toContain(
      "/ayarlar?section=account",
    );
  });
  it("requests recovery with a recovery-specific callback and generic account-enumeration-safe confirmation", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    render(<AccountSettings auth={state} />);
    fireEvent.click(screen.getByRole("button", { name: "Şifremi unuttum" }));
    fireEvent.change(screen.getByLabelText("E-posta adresi"), {
      target: { value: "test@example.com" },
    });
    fireEvent.submit(screen.getByLabelText("E-posta adresi").closest("form")!);
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("işlem uygunsa"),
    );
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith(
      "test@example.com",
      { redirectTo: expect.stringContaining("section=security&flow=recovery") },
    );
  });
  it("does not update a password after failed reauthentication", async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: { code: "invalid_credentials" },
    });
    render(<SecuritySettings auth={{ ...state, user }} />);
    fireEvent.change(screen.getByLabelText("Mevcut şifre"), {
      target: { value: "incorrect" },
    });
    fireEvent.change(screen.getByLabelText("Yeni şifre", { exact: true }), {
      target: { value: "new-example-123" },
    });
    fireEvent.change(screen.getByLabelText("Yeni şifre tekrar"), {
      target: { value: "new-example-123" },
    });
    fireEvent.submit(screen.getByLabelText("Mevcut şifre").closest("form")!);
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "E-posta veya şifre hatalı",
      ),
    );
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("updates a recovery password only after matching valid inputs and clears the recovery flag", async () => {
    auth.updateUser.mockResolvedValue({ data: { user }, error: null });
    const finishRecovery = vi.fn();
    render(
      <SecuritySettings
        auth={{ ...state, user, recovery: true, finishRecovery }}
      />,
    );
    expect(screen.queryByLabelText("Mevcut şifre")).toBeNull();
    fireEvent.change(screen.getByLabelText("Yeni şifre", { exact: true }), {
      target: { value: "new-example-123" },
    });
    fireEvent.change(screen.getByLabelText("Yeni şifre tekrar"), {
      target: { value: "new-example-123" },
    });
    fireEvent.submit(
      screen.getByLabelText("Yeni şifre", { exact: true }).closest("form")!,
    );
    await waitFor(() => expect(finishRecovery).toHaveBeenCalledOnce());
    expect(auth.updateUser).toHaveBeenCalledWith({
      password: "new-example-123",
    });
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });
});
