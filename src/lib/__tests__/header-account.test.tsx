// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { HeaderAccount } from "../../components/HeaderAccount";

const fake = vi.hoisted(() => ({ signOut: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));
vi.mock("../useAuth", () => ({
  useAuth: () => ({ loading: false, user: { email: "test@example.com" } }),
}));
vi.mock("../auth-client", async (original) => ({
  ...(await original<typeof import("../auth-client")>()),
  getAuthClient: () => ({ auth: fake }),
}));
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it("offers local sign-out in the account menu and blocks duplicate submissions", async () => {
  let finish!: (result: { error: null }) => void;
  fake.signOut.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  render(<HeaderAccount />);
  fireEvent.click(screen.getByText("Hesabım"));
  fireEvent.click(screen.getByRole("button", { name: "Çıkış yap" }));
  expect(fake.signOut).toHaveBeenCalledWith({ scope: "local" });
  const pending = screen.getByRole("button", {
    name: "Çıkış yapılıyor…",
  }) as HTMLButtonElement;
  expect(pending.disabled).toBe(true);
  fireEvent.click(pending);
  expect(fake.signOut).toHaveBeenCalledTimes(1);
  finish({ error: null });
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Çıkış yap" })).toBeTruthy(),
  );
  expect(screen.queryByRole("alert")).toBeNull();
});

it("shows a failed sign-out and allows retry without claiming success", async () => {
  fake.signOut.mockResolvedValue({
    error: { code: "over_request_rate_limit" },
  });
  render(<HeaderAccount />);
  fireEvent.click(screen.getByText("Hesabım"));
  fireEvent.click(screen.getByRole("button", { name: "Çıkış yap" }));
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain("Çok fazla deneme"),
  );
  expect(screen.getByText("test@example.com")).toBeTruthy();
  expect(
    (screen.getByRole("button", { name: "Çıkış yap" }) as HTMLButtonElement)
      .disabled,
  ).toBe(false);
});
