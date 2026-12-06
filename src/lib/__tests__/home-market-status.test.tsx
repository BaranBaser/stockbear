// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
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

it("shows initial loading while a feed is running", () => {
  render(
    <HomeMarketStatus
      stocks={pending}
      indexes={previous}
      indexPrices={[]}
      missingSymbols={[]}
      isRefreshing
    />,
  );
  expect(screen.getByText("Yükleniyor…")).toBeTruthy();
});

it("keeps the previous successful update visible and reports feeds that failed", () => {
  render(
    <HomeMarketStatus
      stocks={{ ...previous, isError: true }}
      indexes={{ ...pending, isLoading: false, isError: true }}
      indexPrices={[]}
      missingSymbols={["ISATR", "ISKUR"]}
      isRefreshing={false}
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
});
