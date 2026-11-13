import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  usePortfolio,
  useWatchlist,
  useAlarms,
  useAlarmHistory,
} from "../storage";
import { LocalDataNotice } from "../../components/LocalDataNotice";

afterEach(() => vi.unstubAllGlobals());

describe("local data rendering", () => {
  it("renders SSR and hydration placeholders without reading browser storage", () => {
    const read = vi.fn(() => {
      throw new Error("Browser storage must not be used during SSR");
    });
    vi.stubGlobal(
      "window",
      Object.defineProperty({}, "localStorage", { get: read }),
    );
    function Probe() {
      const portfolio = usePortfolio(),
        watchlist = useWatchlist(),
        alarms = useAlarms(),
        history = useAlarmHistory();
      return createElement(
        "p",
        null,
        `${portfolio.items.length}:${watchlist.list.length}:${alarms.alarms.length}:${history.entries.length}:${portfolio.storage.ready}`,
      );
    }
    expect(renderToString(createElement(Probe))).toContain("0:0:0:0:false");
    expect(read).not.toHaveBeenCalled();
  });

  it("shows an explicit unsaved-data error with retry and raw-backup actions", () => {
    const html = renderToString(
      createElement(LocalDataNotice, {
        label: "Portföy",
        status: {
          ready: true,
          key: "stockbear.portfolio",
          issue: { kind: "write", message: "Değişiklik kaydedilemedi." },
          reload: vi.fn(),
          readBackup: vi.fn(() => null),
        },
      }),
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("Portföy");
    expect(html).toContain("Değişiklik kaydedilemedi.");
    expect(html).toContain("Yeniden oku");
    expect(html).toContain("Mevcut kaydın yedeğini indir");
  });
});
