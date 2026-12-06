import { expect, it, vi } from "vitest";
import { createReportCapture } from "../report-capture";

it("refuses concurrent captures and discards a result if its report changes", async () => {
  let node: object | null = {};
  const guard = createReportCapture(() => node);
  let finish!: (file: string) => void;
  const first = guard.run(() => new Promise<string>((resolve) => { finish = resolve; }));
  const duplicate = vi.fn(async () => "duplicate");
  expect(guard.isBusy()).toBe(true);
  expect(await guard.run(duplicate)).toBeUndefined();
  expect(duplicate).not.toHaveBeenCalled();
  node = {};
  finish("old report");
  await expect(first).rejects.toThrow("Rapor değişti.");
  expect(await guard.run(async () => "new report")).toBe("new report");
  node = null;
  expect(await guard.run(duplicate)).toBeUndefined();
});
