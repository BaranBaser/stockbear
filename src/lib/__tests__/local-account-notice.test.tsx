// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { LocalAccountNotice } from "../../components/LocalAccountNotice";
const fake = vi.hoisted(() => ({ id: "alice" }));
vi.mock("../useAuth", () => ({ useAuth: () => ({ loading: false, user: { id: fake.id } }) }));
beforeEach(() => { sessionStorage.clear(); fake.id = "alice"; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
it("explains shared browser data and warns when another account signs in", () => {
  const component = render(<LocalAccountNotice />);
  expect(screen.getByRole("note").textContent).toContain("ortak yerel verileridir");
  fake.id = "bob"; component.rerender(<LocalAccountNotice />);
  expect(screen.getByRole("alert").textContent).toContain("Hesap değişti.");
  expect(screen.getByRole("alert").textContent).toContain("veri izolasyonu sağlamaz");
});
it("retains the shared-data disclosure when browser storage is blocked", () => {
  vi.spyOn(Storage.prototype,"getItem").mockImplementation(()=>{throw Error("blocked");});
  render(<LocalAccountNotice />);
  expect(screen.getByRole("note").textContent).toContain("diğer hesaplar da görebilir");
});
