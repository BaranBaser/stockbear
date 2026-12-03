// A deadline covers both response headers and body decoding, even if a fetch
// implementation ignores AbortSignal. The native request is also cancelled.
async function fetchBody<T>(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  fetcher: typeof fetch,
  decode: (response: Response) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      (async () => {
        const response = await fetcher(url, {
          ...init,
          signal: controller.signal,
        });
        if (!response.ok)
          throw new Error(
            `Veri sağlayıcısı yanıt vermedi (${response.status}).`,
          );
        return decode(response);
      })(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => {
            controller.abort();
            reject(new Error("Veri sağlayıcısı zaman aşımı."));
          },
          Math.max(1, timeoutMs),
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function fetchJson(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000,
  fetcher: typeof fetch = fetch,
): Promise<unknown> {
  return fetchBody(url, init, timeoutMs, fetcher, (response) =>
    response.json(),
  );
}

export function fetchText(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000,
  fetcher: typeof fetch = fetch,
): Promise<string> {
  return fetchBody(url, init, timeoutMs, fetcher, (response) =>
    response.text(),
  );
}

export function createResourceLoader<T>(
  load: (key: string) => Promise<T>,
  ttlMs: number,
  maxEntries = 100,
) {
  const cache = new Map<
    string,
    { value?: T; at: number; failures: number; openUntil: number }
  >();
  const pending = new Map<string, Promise<T>>();
  return (key: string): Promise<T> => {
    const old = cache.get(key);
    if (old?.value !== undefined && Date.now() - old.at < ttlMs)
      return Promise.resolve(old.value);
    const running = pending.get(key);
    if (running) return running;
    if (old && old.openUntil > Date.now())
      return Promise.reject(
        new Error("Veri sağlayıcısı geçici olarak kullanılamıyor."),
      );
    if (pending.size >= maxEntries)
      return Promise.reject(
        new Error("Servis meşgul. Daha sonra tekrar deneyin."),
      );
    const request = (async () => {
      try {
        const value = await load(key);
        if (cache.size >= maxEntries && !cache.has(key))
          cache.delete(cache.keys().next().value!);
        cache.set(key, { value, at: Date.now(), failures: 0, openUntil: 0 });
        return value;
      } catch (error) {
        const failures = (old?.failures ?? 0) + 1;
        if (cache.size >= maxEntries && !cache.has(key))
          cache.delete(cache.keys().next().value!);
        cache.set(key, {
          at: 0,
          failures,
          openUntil: failures >= 3 ? Date.now() + 30_000 : 0,
        });
        throw error;
      }
    })();
    pending.set(key, request);
    void request.finally(() => pending.delete(key)).catch(() => {});
    return request;
  };
}
