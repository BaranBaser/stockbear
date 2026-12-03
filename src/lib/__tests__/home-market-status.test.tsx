// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { HomeMarketStatus } from "@/components/HomeMarketStatus";

afterEach(cleanup);

const pending = {
  dataUpdatedAt: 0,
  hasData: false,
  isLoading: true,
  isError: false,
};
const previous = {
  dataUpdatedAt: Date.parse("2026-12-03T15:00:00Z"),
  hasData: true,
  isLoading: false,
  isError: false,
};

it("shows initial loading and disables the shared refresh while a feed is running", () => {
  const onRefresh = vi.fn();
  render(
    <HomeMarketStatus
      stocks={pending}
      indexes={previous}
      indexPrices={[]}
      missingSymbols={[]}
      isRefreshing
      onRefresh={onRefresh}
    />,
  );
  expect(screen.getByText("Yükleniyor…")).toBeTruthy();
  const refresh = screen.getByRole<HTMLButtonElement>("button", {
    name: "Yenileniyor…",
  });
  expect(refresh.disabled).toBe(true);
  fireEvent.click(refresh);
  expect(onRefresh).not.toHaveBeenCalled();
});

it("keeps the previous successful update visible and reports feeds that failed", () => {
  const onRefresh = vi.fn();
  render(
    <HomeMarketStatus
      stocks={{ ...previous, isError: true }}
      indexes={{ ...pending, isLoading: false, isError: true }}
      indexPrices={[]}
      missingSymbols={["ISATR", "ISKUR"]}
      isRefreshing={false}
      onRefresh={onRefresh}
    />,
  );
  const alert = within(screen.getByRole("alert"));
  expect(alert.getByText("Hisse verileri yenilenemedi.")).toBeTruthy();
  expect(alert.getByText("Endeks ve kur verileri alınamadı.")).toBeTruthy();
  expect(
    screen.getByText("ISATR, ISKUR", { selector: "summary span" }),
  ).toBeTruthy();
  expect(screen.getByText(/18:00:00/).getAttribute("datetime")).toBe(
    "2026-12-03T15:00:00.000Z",
  );
  fireEvent.click(screen.getByRole("button", { name: "Yenile" }));
  expect(onRefresh).toHaveBeenCalledOnce();
});
