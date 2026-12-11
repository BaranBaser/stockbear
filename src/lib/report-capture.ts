export function createReportCapture<T>(current: () => T | null) {
  let busy = false;
  const run = async <R>(capture: (source: T) => Promise<R>): Promise<R | undefined> => {
    const source = current();
    if (busy || !source) return undefined;
    busy = true;
    try {
      const result = await capture(source);
      if (source !== current()) throw new Error("Rapor değişti.");
      return result;
    } finally {
      busy = false;
    }
  };
  return { run, isBusy: () => busy };
}
