import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { LocalDataNotice } from "@/components/LocalDataNotice";

const ready = { ready: true, issue: null, key: "local", reload: vi.fn(), readBackup: () => null };

describe("local data notice", () => {
  it("names where data is stored and states the sync limitation on request", () => {
    expect(renderToStaticMarkup(<LocalDataNotice status={ready} showLocation />))
      .toContain("Bu tarayıcıda saklanıyor · Cihazlar arasında eşitlenmez.");
    expect(renderToStaticMarkup(<LocalDataNotice status={ready} />)).toBe("");
  });
});
